/* ============================================================
   PROVE - lib/conferma-email.js (conferma dell'indirizzo email)
   ------------------------------------------------------------
       node prove/conferma-email.prove.js

   Niente da installare: Firestore e firebase-admin sono finti e
   stanno qui dentro. Esce con 1 se qualcosa e' rosso.

   COSA DIMOSTRANO. Il baffetto verde nell'elenco deve dire il vero:
     - senza la firma giusta non si conferma niente, e non si legge
       niente;
     - il collegamento di conferma ha un contesto suo: la sua firma
       non apre /completa_iscrizione/, e viceversa;
     - la seconda apertura non sposta la data della prima;
     - la risposta porta nome ed evento, mai email o telefono;
     - il freno e' per scheda: un altro collegamento non ne risente;
     - la mail porta il collegamento sia nell'HTML sia nel testo, e
       senza collegamento resta com'era;
     - il pregresso segna solo chi non ha il campo, non tocca chi ha
       confermato dalla mail, rilanciato non cambia nulla, e non
       tocca gli iscritti di un altro evento;
     - la diretta: alla PRIMA conferma con il clic di chi segue online
       (e non ha annullato) si avvisa la diretta (daConferma, con la
       rete di chi clicca e il momento della scheda), che manda la
       password; mai alla seconda apertura, mai per la sala, mai per
       una scheda annullata, mai con il pregresso; se la diretta si
       rompe, la conferma resta e il log non scrive l'indirizzo;
     - "in attesa di conferma" (inAttesaDiConferma, la regola dei
       promemoria e del riepilogo serale) e' solo chi si e' iscritto
       dal sito e non ha ancora cliccato: mai una scheda inserita a
       mano, arrivata con un Portale o caricata con "Importa", mai una
       senza indirizzo, mai chi lo staff ha segnato presente;
     - la bandiera del giro automatico (`confermaInAttesa`) se ne va
       con la conferma, dal clic e dal pregresso;
     - la mail con il pulsante parte da un posto solo (spedisciConferma):
       con "Rispondi" verso info@, il tag per i log di Brevo, la traccia
       sulla scheda (com'e' andata, da dove, a quale indirizzo, quante
       volte), un secondo tentativo solo per gli errori che passano, e
       "Promemoria:" davanti all'oggetto quando e' il promemoria;
     - lo stato che legge la pagina ('inviata', 'errore', 'in-attesa')
       vale per l'indirizzo di adesso, non per uno corretto dopo;
     - dopo la fine del webinar (che ha la differita) chi si iscrive online
       lo fa per guardare la registrazione: le mail del sito lo dicono,
       senza orario, agenda ne' file .ics;
     - il webinar del 10 dicembre 2026: in attesa come Milano, la mail
       con il pulsante vestita da webinar, dopo il clic il solo file del
       calendario (niente PDF: e' online), e ogni esito di rimandaConferma
       dice la pagina della scheda, per il modulo dei contatti giusto.
   ============================================================ */
'use strict';
const Module = require('module');
const path = require('path');

// ---------- orologio ----------
let orologio = Date.parse('2026-09-26T10:00:00+02:00');
const DateVera = Date;
global.Date = class extends DateVera {
    constructor(...a) { if (a.length) super(...a); else super(orologio); }
    static now() { return orologio; }
};

// ---------- Firestore finto ----------
const dati = new Map();
function applica(vecchio, patch, merge) {
    const base = (merge && vecchio) ? Object.assign({}, vecchio) : {};
    for (const k of Object.keys(patch)) {
        if (patch[k] && patch[k].__incrementa) base[k] = (base[k] || 0) + patch[k].__incrementa;
        else if (patch[k] && patch[k].__togli) delete base[k];
        else base[k] = patch[k];
    }
    return base;
}
function doc(chiave) {
    const self = {
        id: chiave.split('/').pop(),
        get: async () => ({ exists: dati.has(chiave), id: chiave.split('/').pop(), data: () => dati.get(chiave), ref: self }),
        set: async (patch, opz) => { dati.set(chiave, applica(dati.get(chiave), patch, !!(opz && opz.merge))); }
    };
    return self;
}
function collection(nome) {
    const elenco = () => [...dati.keys()].filter(k => k.startsWith(nome + '/'))
        .map(k => ({ id: k.slice(nome.length + 1), data: () => dati.get(k), ref: doc(k) }));
    return {
        doc: (id) => doc(nome + '/' + id),
        get: async () => { const ds = elenco(); return { forEach: f => ds.forEach(f), docs: ds, size: ds.length }; }
    };
}
let commit = 0;
const db = {
    collection: collection,
    batch: () => { const ops = []; return { set: (r, p, o) => ops.push(() => r.set(p, o)), commit: async () => { commit++; for (const f of ops) await f(); } }; },
    // le scritture alla fine, come in Firestore
    runTransaction: async fn => {
        const scritture = [];
        const esito = await fn({ get: r => r.get(), set: (r, p, o) => scritture.push([r, p, o]) });
        for (const [r, p, o] of scritture) await r.set(p, o);
        return esito;
    }
};
const adminFinto = { firestore: { FieldValue: { increment: n => ({ __incrementa: n }), delete: () => ({ __togli: true }) } } };

// ---------- SMTP finto ----------
const posta = [];
let rompiInvio = 0;
let tentativiInvio = 0;
// l'errore che il server finto da' quando e' rotto: di norma uno che non passa
let erroreInvio = () => new Error('server di posta non raggiungibile');
let opzioniTrasporto = null;
const nodemailerFinto = {
    createTransport: (o) => ({
        sendMail: async (msg) => {
            opzioniTrasporto = o;
            tentativiInvio++;
            if (rompiInvio > 0) { rompiInvio--; throw erroreInvio(); }
            posta.push(msg);
            return { response: '250 ok' };
        }
    })
};

// ---------- la diretta finta: chi e' stato avvisato del clic ----------
const avvisiDiretta = [];
let rompiDiretta = false;
const direttaFinta = {
    daConferma: async d => {
        if (rompiDiretta) throw new Error('diretta giu\' per mario.rossi@esempio.it');
        avvisiDiretta.push(d);
        return { esito: 'in-corso' };
    }
};

// ---------- intercetta i require ----------
const veroRequire = Module.prototype.require;
Module.prototype.require = function (nome) {
    if (nome === 'firebase-admin') return adminFinto;
    if (nome === 'nodemailer') return nodemailerFinto;
    if (nome === './diretta-iscrizione') return direttaFinta;
    return veroRequire.apply(this, arguments);
};
process.env.SMTP_HOST = 'smtp.prova'; process.env.SMTP_USER = 'u'; process.env.SMTP_PASS = 'p';
process.env.SMTP_FROM_EMAIL = 'noreply@ngb.it';
process.env.NEWSLETTER_SECRET = 'segreto-di-prova';
process.env.APP_BASE_URL = 'https://nextgenerationbusiness.it';

const RADICE = path.join(__dirname, '..');
const CONF = require(path.join(RADICE, 'lib/conferma-email.js'));
const NL = require(path.join(RADICE, 'lib/newsletter.js'));
const MNGB = require(path.join(RADICE, 'lib/mail-ngb.js'));

// ---------- impalcatura ----------
let ok = 0, ko = 0;
function esigi(cond, che) {
    if (cond) { ok++; console.log('  ok   ' + che); }
    else { ko++; console.log('  KO   ' + che); }
}
async function prova(titolo, fn) {
    console.log('\n' + titolo);
    try { await fn(); }
    catch (e) { ko++; console.log('  KO   eccezione: ' + (e && e.stack)); }
}
function azzera() {
    dati.clear(); commit = 0; posta.length = 0; rompiInvio = 0; tentativiInvio = 0; avvisiDiretta.length = 0; rompiDiretta = false;
    erroreInvio = () => new Error('server di posta non raggiungibile');
    orologio = Date.parse('2026-09-26T10:00:00+02:00');
}
const PAGINA = 'Napoli 2 Ottobre 2026 - Manifestazione di interesse';
const ID = 'mario-rossi@esempio-it|20-09-2026 10:00:00';
const ROSSI = { pagina: PAGINA, data: '20/09/2026 10:00:00', nome: 'Mario', cognome: 'Rossi', email: 'mario.rossi@esempio.it', telefono: '333', azienda: 'Rossi Srl' };
const token = () => NL.firmaConfermaEmail(ID);

(async () => {

    await prova('La firma: contesto suo, confronto a tempo costante', async () => {
        esigi(NL.firmaConfermaEmail(ID) !== NL.firmaCompleta(ID), 'la firma di conferma non e\' quella di "completa i dati"');
        esigi(NL.firmaConfermaEmailValida(ID, NL.firmaConfermaEmail(ID)), 'la firma giusta passa');
        esigi(!NL.firmaConfermaEmailValida(ID, NL.firmaCompleta(ID)), 'la firma di "completa i dati" NON conferma l\'indirizzo');
        esigi(!NL.firmaCompletaValida(ID, NL.firmaConfermaEmail(ID)), 'e quella di conferma NON apre "completa i dati"');
        esigi(!NL.firmaConfermaEmailValida(ID, ''), 'senza token non passa');
        const link = NL.linkConfermaEmail(ID);
        esigi(link.indexOf('https://nextgenerationbusiness.it/conferma_email/?d=') === 0 && link.indexOf('&t=' + encodeURIComponent(token())) > 0, 'il collegamento porta d e t sulla pagina giusta');
    });

    await prova('Senza firma buona: niente, e nessuna lettura', async () => {
        azzera();
        dati.set('iscrizioni/' + ID, Object.assign({}, ROSSI));
        const r1 = await CONF.conferma(db, { d: ID, t: 'sbagliato' });
        esigi(r1.stato === 403 && r1.corpo.ok === false && !('nome' in r1.corpo), 'firma sbagliata: 403 e nessun dato');
        const r2 = await CONF.conferma(db, { d: ID });
        esigi(r2.stato === 403, 'senza token: 403');
        const r3 = await CONF.conferma(db, { d: 'altro', t: token() });
        esigi(r3.stato === 403, 'la firma di una scheda non vale per un\'altra');
        esigi(!CONF.confermata(dati.get('iscrizioni/' + ID)), 'la scheda e\' rimasta senza conferma');
    });

    await prova('La conferma: idempotente, e risponde il minimo', async () => {
        azzera();
        dati.set('iscrizioni/' + ID, Object.assign({}, ROSSI));
        const r = await CONF.conferma(db, { d: ID, t: token() });
        esigi(r.stato === 200 && r.corpo.ok && r.corpo.gia === false && r.corpo.quando === Date.now(), 'confermato adesso');
        esigi(r.corpo.nome === 'Mario' && r.corpo.evento === 'Napoli 2 Ottobre 2026', 'nome ed evento per la pagina');
        esigi(!('email' in r.corpo) && !('telefono' in r.corpo) && !('cognome' in r.corpo) && !('azienda' in r.corpo), 'niente email, telefono, cognome o azienda');
        const s = dati.get('iscrizioni/' + ID);
        esigi(s.emailConfermata && s.emailConfermata.come === 'mail' && s.emailConfermata.quando === Date.now(), 'sulla scheda: come "mail", con la data');
        esigi(s.nome === 'Mario' && s.telefono === '333', 'il resto della scheda e\' intatto (merge)');
        esigi((dati.get('meta/iscrizioni') || {}).rev === 1, 'la revisione e\' alzata: l\'area riservata rilegge');
        const prima = s.emailConfermata.quando;
        orologio += 60 * 60 * 1000;
        const r2 = await CONF.conferma(db, { d: ID, t: token() });
        esigi(r2.corpo.ok && r2.corpo.gia === true && r2.corpo.quando === prima, 'la seconda apertura dice "gia\'" e tiene la prima data');
        esigi(dati.get('iscrizioni/' + ID).emailConfermata.quando === prima && (dati.get('meta/iscrizioni') || {}).rev === 1, 'e non riscrive niente');
        const n = await CONF.conferma(db, { d: 'x|y', t: NL.firmaConfermaEmail('x|y') });
        esigi(n.stato === 404, 'scheda inesistente con firma buona: 404');
        dati.set('iscrizioni/senza', { pagina: PAGINA, nome: 'Posto', cognome: 'Due' });
        const z = await CONF.conferma(db, { d: 'senza', t: NL.firmaConfermaEmail('senza') });
        esigi(z.stato === 400, 'una scheda-partecipante senza email non ha niente da confermare');
    });

    await prova('Dopo la conferma parte l\'invito, con il PDF, una volta sola', async () => {
        azzera();
        dati.set('iscrizioni/' + ID, Object.assign({}, ROSSI));
        const r = await CONF.conferma(db, { d: ID, t: token() });
        esigi(r.corpo.ok && r.corpo.invito === true && r.corpo.online === false, 'la risposta dice che l\'invito e\' partito');
        esigi(posta.length === 1 && posta[0].to === ROSSI.email, 'una mail, all\'iscritto');
        esigi(/Il tuo invito/.test(posta[0].subject) && /esibiscilo al desk/.test(posta[0].html), 'e\' la mail dell\'invito');
        esigi(/Hotel Eurostars Excelsior/.test(posta[0].html) && /2 ottobre 2026/.test(posta[0].text), 'con giorno e sede di Napoli');
        const all = posta[0].attachments || [];
        esigi(all.length === 1 && all[0].contentType === 'application/pdf' && /^Invito-NGB-Mario-Rossi\.pdf$/.test(all[0].filename), 'con l\'invito in PDF allegato');
        esigi(Buffer.isBuffer(all[0].content) && all[0].content.slice(0, 5).toString('latin1') === '%PDF-' && /%%EOF/.test(all[0].content.toString('latin1')), 'e il PDF e\' un PDF intero');
        const s = dati.get('iscrizioni/' + ID);
        esigi(s.mailInvito && s.mailInvito.ok === true, 'sulla scheda: invito partito');
        const r2 = await CONF.conferma(db, { d: ID, t: token() });
        esigi(r2.corpo.gia === true && posta.length === 1, 'la seconda apertura non rimanda l\'invito');
    });

    await prova('Chi segue online riceve la conferma senza PDF; se la posta e\' giu\' la conferma resta', async () => {
        azzera();
        dati.set('iscrizioni/on', Object.assign({}, ROSSI, { email: 'on@line.it', modalita: 'online' }));
        const r = await CONF.conferma(db, { d: 'on', t: NL.firmaConfermaEmail('on') });
        esigi(r.corpo.invito === true && r.corpo.online === true, 'online: mail partita, segnalato come online');
        esigi(posta.length === 1 && !posta[0].attachments && /Indirizzo confermato/.test(posta[0].subject) && /collegamento/.test(posta[0].html), 'senza allegato, con il promemoria del collegamento');
        azzera();
        dati.set('iscrizioni/' + ID, Object.assign({}, ROSSI));
        rompiInvio = 1;
        const k = await CONF.conferma(db, { d: ID, t: token() });
        esigi(k.corpo.ok && k.corpo.gia === false && k.corpo.invito === false, 'posta giu\': l\'indirizzo e\' confermato lo stesso, l\'invito no');
        const s = dati.get('iscrizioni/' + ID);
        esigi(s.emailConfermata.come === 'mail' && s.mailInvito.ok === false && /non raggiungibile/.test(s.mailInvito.errore), 'sulla scheda: confermato, invito non partito con il motivo');
    });

    await prova('Il freno e\' per scheda', async () => {
        azzera();
        dati.set('iscrizioni/' + ID, Object.assign({}, ROSSI));
        dati.set('iscrizioni/altra', Object.assign({}, ROSSI, { email: 'anna@bianchi.it' }));
        let ultimo = null;
        for (let i = 0; i < CONF.RL_MAX + 2; i++) ultimo = await CONF.conferma(db, { d: ID, t: token() });
        esigi(ultimo.stato === 429, 'dopo ' + CONF.RL_MAX + ' tentativi la stessa scheda e\' frenata');
        const a = await CONF.conferma(db, { d: 'altra', t: NL.firmaConfermaEmail('altra') });
        esigi(a.stato === 200 && a.corpo.ok, 'un\'altra scheda passa lo stesso');
    });

    await prova('La mail: il collegamento sta nell\'HTML e nel testo', async () => {
        const link = NL.linkConfermaEmail(ID);
        const m = MNGB.confermaSito({ nome: 'Mario', cognome: 'Rossi', email: ROSSI.email, azienda: 'Rossi Srl', pagina: PAGINA, data: ROSSI.data }, NL.linkCompleta(ID), link);
        const attesoHtml = 'href="' + link.replace(/&/g, '&amp;') + '"';
        esigi(m.html.indexOf(attesoHtml) > 0, 'il pulsante punta al collegamento di conferma');
        esigi(m.html.indexOf('Conferma il tuo indirizzo email') > 0, 'con il testo del pulsante');
        esigi(m.html.indexOf(attesoHtml) < m.html.indexOf('Modifica o annulla'), 'e sta PRIMA del pulsante "modifica o annulla"');
        /* Sotto il pulsante non c'e' piu' l'indirizzo lungo da copiare (sul
           telefono era illeggibile): chi non puo' toccare il pulsante lo trova
           nella versione di solo testo, qui sotto. */
        esigi(m.html.split(attesoHtml).length - 1 === 1 && m.html.indexOf('copia questo indirizzo') < 0, 'un pulsante solo, senza l\'indirizzo lungo da copiare');
        esigi(m.html.indexOf('height="48"') > 0 && m.html.indexOf('display:block;padding:14px') > 0, 'il pulsante e\' alto almeno 44px, a blocco pieno');
        const righe = m.testo.split('\n\n');
        esigi(righe[2] === 'Conferma il tuo indirizzo email (un clic): ' + link, 'nel testo semplice il collegamento e\' subito dopo il saluto');
        const senza = MNGB.confermaSito({ nome: 'Mario', cognome: 'Rossi', email: ROSSI.email, pagina: PAGINA, data: ROSSI.data }, NL.linkCompleta(ID));
        esigi(senza.html.indexOf('Conferma il tuo indirizzo') < 0 && senza.testo.indexOf('conferma_email') < 0, 'senza collegamento la mail resta com\'era');
        const dm = CONF.mailDiConferma(ID, ROSSI);
        esigi(dm && dm.to === ROSSI.email && dm.html.indexOf(attesoHtml) > 0, 'la mail rimandata dall\'area riservata e\' la stessa, allo stesso indirizzo');
        esigi(CONF.mailDiConferma('x', { nome: 'Senza' }) === null, 'senza indirizzo non c\'e\' mail');
    });

    await prova('La mail di chi segue online non parla del PDF (e\' solo per chi viene in sala)', async () => {
        const link = NL.linkConfermaEmail(ID);
        const base = { nome: 'Mario', cognome: 'Rossi', email: ROSSI.email, azienda: 'Rossi Srl', pagina: PAGINA, data: ROSSI.data };
        const online = MNGB.confermaSito(Object.assign({ modalita: 'online' }, base), NL.linkCompleta(ID), link);
        esigi(!/pdf/i.test(online.html) && !/pdf/i.test(online.testo) && !/pdf/i.test(online.oggetto), 'online: nessun PDF nell\'HTML, nel testo e nell\'oggetto');
        esigi(online.html.indexOf('È l&#39;indirizzo con cui entrerai nella diretta') > 0 || online.html.indexOf('È l\'indirizzo con cui entrerai nella diretta') > 0,
            'online: il blocco della conferma ricorda che e\' l\'indirizzo per entrare nella diretta');
        esigi(online.html.indexOf('Conferma il tuo indirizzo email') > 0, 'online: il pulsante di conferma c\'e\'');
        const attesa = MNGB.confermaSito(Object.assign({ modalita: 'online', listaAttesa: true }, base), NL.linkCompleta(ID), link);
        esigi(!/pdf/i.test(attesa.html + attesa.testo), 'online in lista d\'attesa per la sala: nessun PDF');
        const sala = MNGB.confermaSito(Object.assign({ modalita: 'presenza' }, base), NL.linkCompleta(ID), link);
        esigi(/invito in PDF da esibire all(&#39;|')ingresso/.test(sala.html) && /invito in PDF/.test(sala.testo), 'in sala: il PDF da esibire all\'ingresso c\'e\' ancora');
        const secondaOnline = MNGB.invitoIngresso(Object.assign({ modalita: 'online', evento: {} }, base), NL.linkCompleta(ID));
        esigi(!/pdf/i.test(secondaOnline.html + secondaOnline.testo + secondaOnline.oggetto), 'online: nemmeno la seconda mail (indirizzo confermato) parla del PDF');
    });

    await prova('Il pregresso: d\'ufficio, solo chi non ha il campo, solo quell\'evento', async () => {
        azzera();
        dati.set('iscrizioni/a', Object.assign({}, ROSSI));
        dati.set('iscrizioni/b', Object.assign({}, ROSSI, { email: 'anna@bianchi.it', pagina: 'Napoli 2 Ottobre 2026' }));
        dati.set('iscrizioni/c', Object.assign({}, ROSSI, { email: 'gia@mail.it', emailConfermata: { quando: 5, come: 'mail' } }));
        dati.set('iscrizioni/v', Object.assign({}, ROSSI, { email: 'verona@x.it', pagina: 'Verona 20 Marzo 2026' }));
        const r = await CONF.pregresso(db, { filtro: 'napoli', da: 'admin@revilaw.it' });
        esigi(r.stato === 200 && r.corpo.segnate === 2 && r.corpo.giaConfermate === 1, 'due segnate, una era gia\' confermata');
        esigi(dati.get('iscrizioni/a').emailConfermata.come === 'pregresso' && dati.get('iscrizioni/a').emailConfermata.da === 'admin@revilaw.it', 'come "pregresso", con chi lo ha lanciato');
        esigi(dati.get('iscrizioni/b').emailConfermata.come === 'pregresso', 'anche la scheda con il titolo corto (inserita a mano)');
        esigi(dati.get('iscrizioni/c').emailConfermata.come === 'mail' && dati.get('iscrizioni/c').emailConfermata.quando === 5, 'chi ha confermato dalla mail resta com\'era');
        esigi(!dati.get('iscrizioni/v').emailConfermata, 'l\'iscritto di Verona non e\' toccato');
        esigi((dati.get('meta/iscrizioni') || {}).rev === 1, 'revisione alzata una volta');
        const r2 = await CONF.pregresso(db, { filtro: 'napoli', da: 'admin@revilaw.it' });
        esigi(r2.corpo.segnate === 0 && r2.corpo.giaConfermate === 3 && (dati.get('meta/iscrizioni') || {}).rev === 1, 'rilanciato: niente da segnare, niente riscritto');
        const v = await CONF.pregresso(db, {});
        esigi(v.stato === 400, 'senza evento e\' rifiutato');
    });

    await prova('La diretta: la password parte dopo il clic, e solo cosi\'', async () => {
        azzera();
        const ricevuto = { toMillis: () => Date.parse('2026-09-25T09:00:00+02:00') };
        dati.set('iscrizioni/on', Object.assign({}, ROSSI, { modalita: 'online', ricevuto: ricevuto }));
        const r = await CONF.conferma(db, { d: 'on', t: NL.firmaConfermaEmail('on') }, { ip: '10.1.2.3' });
        const a = avvisiDiretta[0] || {};
        esigi(r.stato === 200 && r.corpo.ok && avvisiDiretta.length === 1, 'online, prima conferma: la diretta e\' avvisata una volta');
        esigi(a.email === ROSSI.email && a.nome === 'Mario' && a.cognome === 'Rossi' && a.azienda === 'Rossi Srl' && a.pagina === PAGINA
            && a.ip === '10.1.2.3' && a.ricevutoMs === Date.parse('2026-09-25T09:00:00+02:00'), 'con i dati della scheda, la rete di chi clicca e il momento della scheda');
        await CONF.conferma(db, { d: 'on', t: NL.firmaConfermaEmail('on') }, { ip: '10.1.2.3' });
        esigi(avvisiDiretta.length === 1, 'la seconda apertura non avvisa di nuovo');
        dati.set('iscrizioni/sala', Object.assign({}, ROSSI, { email: 'sala@x.it' }));
        dati.set('iscrizioni/ann', Object.assign({}, ROSSI, { email: 'ann@x.it', modalita: 'online', annullato: true }));
        await CONF.conferma(db, { d: 'sala', t: NL.firmaConfermaEmail('sala') });
        await CONF.conferma(db, { d: 'ann', t: NL.firmaConfermaEmail('ann') });
        esigi(avvisiDiretta.length === 1 && dati.get('iscrizioni/sala').emailConfermata && dati.get('iscrizioni/ann').emailConfermata,
            'in sala, o con la scheda annullata: confermate, ma la diretta non e\' avvisata');
        dati.set('iscrizioni/preg', Object.assign({}, ROSSI, { email: 'preg@x.it', modalita: 'online' }));
        await CONF.pregresso(db, { filtro: 'napoli', da: 'admin@revilaw.it' });
        esigi(avvisiDiretta.length === 1 && dati.get('iscrizioni/preg').emailConfermata.come === 'pregresso', 'il pregresso non avvisa la diretta');
        dati.set('iscrizioni/rotta', Object.assign({}, ROSSI, { email: 'rotta@x.it', modalita: 'online' }));
        rompiDiretta = true;
        const righe = [];
        const errVero = console.error;
        console.error = (...x) => righe.push(x.join(' '));
        let rr;
        try { rr = await CONF.conferma(db, { d: 'rotta', t: NL.firmaConfermaEmail('rotta') }); } finally { console.error = errVero; }
        esigi(rr.stato === 200 && rr.corpo.ok && dati.get('iscrizioni/rotta').emailConfermata.come === 'mail' && rr.corpo.invito === true,
            'la diretta si rompe: l\'indirizzo e\' confermato lo stesso, e l\'invito parte');
        esigi(righe.some(x => /Diretta: conferma dell'indirizzo non passata alla diretta: diretta giu' per <email>/.test(x)) && !righe.some(x => /@esempio/.test(x)),
            'il log lo dice senza l\'indirizzo');
    });

    await prova('In attesa di conferma: solo chi si e\' iscritto dal sito e non ha ancora cliccato', async () => {
        const A = CONF.inAttesaDiConferma;
        const sito = { pagina: 'Milano 26 Febbraio 2027 - Iscrizione', email: 'chi@x.it', nome: 'Chi' };
        esigi(A(sito) === true, 'dal sito, senza conferma: in attesa');
        esigi(A(Object.assign({}, sito, { emailConfermata: { quando: 1, come: 'mail' } })) === false, 'confermata con il clic: no');
        esigi(A(Object.assign({}, sito, { emailConfermata: { quando: 1, come: 'pregresso' } })) === false, 'confermata d\'ufficio (pregresso): no');
        esigi(A(Object.assign({}, sito, { emailConfermata: { quando: 0 } })) === true, 'un campo senza data non e\' una conferma');
        esigi(A(Object.assign({}, sito, { annullato: { quando: 1 } })) === false, 'annullata: no');
        esigi(A(Object.assign({}, sito, { email: '  ' })) === false && A(Object.assign({}, sito, { email: undefined })) === false, 'senza indirizzo non c\'e\' niente da confermare');
        esigi(A(Object.assign({}, sito, { inserito: { da: 'segreteria@revilaw.it', quando: 1 } })) === false, 'inserita a mano dall\'area riservata: no');
        esigi(A(Object.assign({}, sito, { extra: { Portale: 'Eventbrite' } })) === false && A(Object.assign({}, sito, { extra: { Portale: 'Desk Revilaw' } })) === false,
            'arrivata da un altro portale o dal desk: no');
        esigi(A(Object.assign({}, sito, { extra: { Partecipanti: '1' } })) === true, 'altre colonne aggiuntive non cambiano niente');
        esigi(A(Object.assign({}, sito, { importato: true, extra: { Ruolo: 'CFO' } })) === false,
            'caricata con "Importa" (nessuna mail di conferma partita): no');
        esigi(A(Object.assign({}, sito, { importato: true, mailConferma: { quando: 1, ok: true, errore: '' }, extra: { 'Invito B2B': 'si' } })) === true,
            'dal sito e poi aggiornata da un\'importazione (la mail era partita): si\'');
        esigi(A(Object.assign({}, sito, { importato: true, mailConferma: { quando: 1, ok: true }, emailConfermata: { quando: 2, come: 'mail' } })) === false,
            'e confermata dopo: no');
        esigi(A(Object.assign({}, sito, { mailConferma: { quando: 1, ok: false, errore: 'casella inesistente' } })) === true,
            'dal sito con la mail fallita: resta in attesa (dal menu si rimanda)');
        esigi(A(sito, { stato: 'presente' }) === false, 'segnata presente dallo staff: no, era in sala');
        esigi(A(sito, { stato: 'confermato' }) === true && A(sito, { stato: 'assente' }) === true && A(sito, { modalita: 'online' }) === true && A(sito, {}) === true && A(sito, null) === true,
            'segnata "confermato", assente, spostata o senza presenza: resta in attesa');
        esigi(A(null) === false && A(undefined) === false, 'nessuna scheda: no');
    });

    await prova('La bandiera del giro automatico: la conferma e il pregresso la tolgono', async () => {
        azzera();
        // una scheda sua: quella delle prove di prima ha gia' consumato il freno
        dati.set('iscrizioni/bandiera', Object.assign({}, ROSSI, { confermaInAttesa: true }));
        await CONF.conferma(db, { d: 'bandiera', t: NL.firmaConfermaEmail('bandiera') });
        const s = dati.get('iscrizioni/bandiera');
        esigi(s.emailConfermata && !('confermaInAttesa' in s), 'confermata dal clic: la bandiera non c\'e\' piu\'');
        dati.set('iscrizioni/p', Object.assign({}, ROSSI, { email: 'p@x.it', confermaInAttesa: true }));
        dati.set('iscrizioni/v', Object.assign({}, ROSSI, { email: 'v@x.it', pagina: 'Verona 20 Marzo 2026', confermaInAttesa: true }));
        await CONF.pregresso(db, { filtro: 'napoli', da: 'admin@revilaw.it' });
        esigi(dati.get('iscrizioni/p').emailConfermata.come === 'pregresso' && !('confermaInAttesa' in dati.get('iscrizioni/p')),
            'confermata d\'ufficio: la bandiera non c\'e\' piu\'');
        esigi(dati.get('iscrizioni/v').confermaInAttesa === true, 'un altro evento non si tocca');
    });

    await prova('La mail con il pulsante: un posto solo, e la traccia sulla scheda', async () => {
        azzera();
        const M = 'Milano 26 Febbraio 2027 - Iscrizione';
        const x = Object.assign({}, ROSSI, { pagina: M, email: 'Mario.Rossi@Esempio.it' });
        dati.set('iscrizioni/m', x);
        const e = await CONF.spedisciConferma(db, 'm', x, { via: 'iscrizione' });
        const m = posta[0] || {};
        esigi(e.ok && e.a === 'mario.rossi@esempio.it' && posta.length === 1 && m.to === 'Mario.Rossi@Esempio.it', 'parte, all\'indirizzo della scheda');
        esigi(m.replyTo === 'info@nextgenerationbusiness.it', '"Rispondi" scrive a info@, non a noreply');
        esigi(m.headers && m.headers['X-Mailin-Tag'] === 'conferma-iscrizione', 'con il tag per ritrovarla nei log di Brevo');
        esigi(/^Richiesta di conferma/.test(m.subject) && m.html.indexOf(NL.linkConfermaEmail('m').replace(/&/g, '&amp;')) > 0,
            'ed e\' la mail con il pulsante firmato per quella scheda');
        esigi(opzioniTrasporto && opzioniTrasporto.connectionTimeout === 8000 && opzioniTrasporto.greetingTimeout === 8000
            && opzioniTrasporto.socketTimeout === 15000 && opzioniTrasporto.dnsTimeout === 5000, 'il server di posta ha i tempi massimi');
        let s = dati.get('iscrizioni/m');
        esigi(s.mailConferma.ok === true && s.mailConferma.via === 'iscrizione' && s.mailConferma.a === 'mario.rossi@esempio.it' && s.mailConferma.quando === Date.now(),
            'sulla scheda: partita, da dove, a quale indirizzo');
        esigi(s.invioConferma.tentativi === 1 && s.invioConferma.falliti === 0 && s.invioConferma.ultimo === Date.now(), 'e il conto degli invii');
        esigi(CONF.statoMail(s) === 'inviata', 'la pagina legge "inviata"');

        // un errore che non passa: un tentativo solo, e la traccia dice perche'
        rompiInvio = 1; tentativiInvio = 0;
        const errori = [];
        const errVero = console.error;
        console.error = (...a) => errori.push(a.join(' '));
        let e2;
        try { e2 = await CONF.spedisciConferma(db, 'm', s, { via: 'staff' }); } finally { console.error = errVero; }
        s = dati.get('iscrizioni/m');
        esigi(!e2.ok && tentativiInvio === 1, 'un errore che non passa: un tentativo solo');
        esigi(s.mailConferma.ok === false && /non raggiungibile/.test(s.mailConferma.errore) && s.mailConferma.via === 'staff', 'sulla scheda: non partita, con il motivo');
        esigi(s.invioConferma.tentativi === 2 && s.invioConferma.falliti === 1, 'due invii, uno fallito di fila');
        esigi(CONF.statoMail(s) === 'errore' && errori.some(r => /Mail di conferma \(staff\) non inviata/.test(r)), 'la pagina legge "errore", il log lo dice');

        // un errore che passa (tempo scaduto): si riprova una volta, dopo un attimo
        rompiInvio = 1; tentativiInvio = 0; posta.length = 0;
        erroreInvio = () => Object.assign(new Error('Connection timeout'), { code: 'ETIMEDOUT' });
        const e3 = await CONF.spedisciConferma(db, 'm', s, { via: 'automatico' });
        s = dati.get('iscrizioni/m');
        esigi(e3.ok && tentativiInvio === 2 && posta.length === 1, 'tempo scaduto: secondo tentativo, e parte');
        esigi(s.mailConferma.ok === true && s.invioConferma.falliti === 0 && s.invioConferma.tentativi === 3, 'il riuscito azzera i fallimenti di fila');
        rompiInvio = 2; tentativiInvio = 0;
        erroreInvio = () => Object.assign(new Error('451 riprova piu\' tardi'), { responseCode: 451 });
        console.error = () => { };
        let e4;
        try { e4 = await CONF.spedisciConferma(db, 'm', dati.get('iscrizioni/m'), { via: 'automatico' }); } finally { console.error = errVero; }
        esigi(!e4.ok && tentativiInvio === 2, 'un 4xx due volte: due tentativi, non tre');
        esigi(CONF.transitorio({ responseCode: 550 }) === false && CONF.transitorio({ code: 'EAUTH' }) === false && CONF.transitorio({ code: 'ECONNRESET' }) === true,
            'un 5xx e l\'autenticazione non si riprovano; una connessione caduta si\'');

        // il promemoria
        posta.length = 0;
        await CONF.spedisciConferma(db, 'm', dati.get('iscrizioni/m'), { via: 'promemoria' });
        esigi(/^Promemoria: Richiesta di conferma/.test((posta[0] || {}).subject), 'il promemoria ha "Promemoria:" davanti all\'oggetto');
        // la copia nascosta a chi la rimanda dall'area riservata, e "Rispondi" da variabile
        posta.length = 0;
        process.env.CONFERMA_RISPONDI_A = 'segreteria@revilaw.it';
        await CONF.spedisciConferma(db, 'm', dati.get('iscrizioni/m'), { via: 'staff', bcc: ['op@revilaw.it'] });
        delete process.env.CONFERMA_RISPONDI_A;
        esigi(posta[0] && posta[0].bcc && posta[0].bcc[0] === 'op@revilaw.it' && posta[0].replyTo === 'segreteria@revilaw.it',
            'copia nascosta all\'operatore, "Rispondi" da CONFERMA_RISPONDI_A');
        esigi(!('confermaInAttesa' in dati.get('iscrizioni/m')), 'senza `attesa` la bandiera non si scrive');
        await CONF.spedisciConferma(db, 'm', dati.get('iscrizioni/m'), { via: 'rimanda', attesa: true });
        esigi(dati.get('iscrizioni/m').confermaInAttesa === true, 'con `attesa` la scheda torna nel giro automatico');
        const senza = await CONF.spedisciConferma(db, 'nessuno', { nome: 'Senza' }, {});
        esigi(!senza.ok && !dati.has('iscrizioni/nessuno'), 'senza indirizzo non parte e non scrive niente');
    });

    await prova('Il webinar: in attesa come Milano, la mail vestita da webinar, l\'invito online con il solo calendario, e il rinvio dice l\'evento', async () => {
        azzera();
        const W = 'Webinar 10 Dicembre 2026 - Iscrizione';
        const web = { pagina: W, email: 'web@x.it', nome: 'Wanda', cognome: 'Web', azienda: 'Web srl', data: '20/11/2026 10:00:00', modalita: 'online' };
        esigi(CONF.inAttesaDiConferma(web) === true && CONF.inAttesaDiConferma(Object.assign({}, web, { emailConfermata: { quando: 1, come: 'mail' } })) === false, 'dal sito e senza clic: in attesa; confermata: no');
        esigi(CONF.inAttesaDiConferma(Object.assign({}, web, { inserito: { da: 'x', quando: 1 } })) === false && CONF.inAttesaDiConferma(Object.assign({}, web, { annullato: { quando: 1 } })) === false, 'inserita a mano o annullata: no');
        const d = CONF.dettagliEvento(W);
        esigi(d.online === true && d.quando === 'Giovedì 10 dicembre 2026' && d.orario === 'Dalle 15.00 alle 17.00' && d.luogo === 'Online, in diretta sul sito' && d.indirizzo === ''
            && d.inizio === '2026-12-10T15:00:00+01:00' && d.fine === '2026-12-10T17:00:00+01:00' && d.url === 'https://nextgenerationbusiness.it/webinar_dicembre_2026/',
            'i dettagli del webinar: online, con orario e pagina, senza indirizzo');
        esigi(CONF.dettagliEvento('Milano 26 Febbraio 2027 - Iscrizione').online === false && CONF.dettagliEvento(PAGINA).online === false && !('online' in CONF.dettagliEvento('Boh')), 'Milano e Napoli non sono online');
        // la mail con il pulsante
        const link = NL.linkConfermaEmail('w');
        const m = MNGB.confermaSito(web, NL.linkCompleta('w'), link);
        esigi(m.oggetto === 'Richiesta di conferma - Next Generation Business, Webinar 10 Dicembre 2026' && /Webinar &middot; 10 dicembre 2026/.test(m.html)
            && /Come migliorare il merito creditizio\. Il ruolo del bilancio, della revisione legale e degli adeguati assetti/.test(m.html) && /Online, in diretta/.test(m.html), 'la testata del webinar');
        esigi(/Webinar &middot; 10 dicembre 2026 &middot; Online, in diretta<\/td>/.test(m.html) && /webinar_dicembre_2026/.test(m.html), 'e il piede, con la sua pagina');
        esigi(m.testo.split('\n\n')[1] === 'Gentile Wanda Web, la tua iscrizione al webinar Next Generation Business del 10 dicembre 2026 è stata registrata.',
            'il sommario parla del webinar, per data, senza "per la partecipazione online"', m.testo.split('\n\n')[1]);
        esigi(m.html.indexOf('href="' + link.replace(/&/g, '&amp;') + '"') > 0 && !/pdf/i.test(m.html + m.testo), 'con il pulsante, e senza PDF');
        // gli allegati dell'invito: online, solo il calendario
        const all = CONF.allegatiInvito('w', web);
        esigi(all.length === 1 && all[0].filename === 'Next-Generation-Business-Webinar.ics' && /^text\/calendar/.test(all[0].contentType), 'per chi segue online il solo file .ics, nessun PDF', JSON.stringify(all.map(a => a.filename)));
        const ics = String(all[0].content);
        esigi(/DTSTART:20261210T140000Z/.test(ics) && /DTEND:20261210T160000Z/.test(ics) && /SUMMARY:Next Generation Business - Webinar/.test(ics) && /webinar_dicembre_2026/.test(ics), 'il calendario ha ora e collegamento del webinar');
        // la conferma: la diretta e' avvisata, l'invito parte con il calendario
        dati.set('iscrizioni/w', Object.assign({}, web));
        const r = await CONF.conferma(db, { d: 'w', t: NL.firmaConfermaEmail('w') });
        esigi(r.corpo.ok && r.corpo.online === true && r.corpo.invito === true && r.corpo.evento === 'Webinar 10 Dicembre 2026', 'confermata: online, invito partito, l\'evento per la pagina');
        esigi(avvisiDiretta.length === 1 && avvisiDiretta[0].pagina === W && avvisiDiretta[0].email === 'web@x.it', 'la diretta e\' avvisata');
        esigi(posta.length === 1 && posta[0].subject === 'Indirizzo confermato - Next Generation Business, Webinar 10 Dicembre 2026' && /Webinar &middot; 10 dicembre 2026/.test(posta[0].html)
            && (posta[0].attachments || []).length === 1 && /\.ics$/.test(posta[0].attachments[0].filename) && !/pdf/i.test(posta[0].html + posta[0].text),
            'la mail dell\'indirizzo confermato: vestita da webinar, con il solo calendario', posta[0] && posta[0].subject);
        // rimandaConferma dice sempre la pagina della scheda: e' da li' che si sceglie il modulo dei contatti
        azzera();
        dati.set('iscrizioni/wc', Object.assign({}, web, { emailConfermata: { quando: 1, come: 'mail' } }));
        dati.set('iscrizioni/wn', Object.assign({}, ROSSI));
        dati.set('iscrizioni/wa', Object.assign({}, web, { mailConferma: { quando: Date.now() - 10000, ok: true, errore: '', a: 'web@x.it' } }));
        dati.set('iscrizioni/wi', Object.assign({}, web));
        const rc = await CONF.rimandaConferma(db, 'wc');
        esigi(rc.esito === 'confermata' && rc.pagina === W, 'gia\' confermata: "confermata", con la pagina');
        const rn = await CONF.rimandaConferma(db, 'wn');
        esigi(rn.esito === 'fuori' && rn.pagina === PAGINA, 'un evento senza conferma (Napoli): "fuori", con la pagina');
        const ra = await CONF.rimandaConferma(db, 'wa');
        esigi(ra.esito === 'attesa' && ra.attesa > 0 && ra.attesa <= 120 && ra.ultimoOk === true && ra.pagina === W, 'dentro i due minuti: "attesa", con la pagina');
        const ri = await CONF.rimandaConferma(db, 'wi');
        esigi(ri.esito === 'inviata' && ri.a === 'web@x.it' && ri.pagina === W && posta.length === 1 && /Webinar 10 Dicembre 2026/.test(posta[0].subject),
            'rimandata: "inviata", con l\'indirizzo e la pagina, e la mail e\' quella del webinar');
        const rx = await CONF.rimandaConferma(db, 'manca');
        esigi(rx.esito === 'assente' && !('pagina' in rx), 'una scheda che non c\'e\': "assente", senza pagina');
    });

    await prova('Il webinar dopo la fine: chi si iscrive lo fa per la differita (mail del sito senza orario ne\' agenda)', async () => {
        azzera();
        const W = 'Webinar 10 Dicembre 2026 - Iscrizione';
        const web = { pagina: W, email: 'dopo@x.it', nome: 'Dario', cognome: 'Dopo', azienda: 'Dopo srl', data: '11/12/2026 10:00:00', modalita: 'online' };
        const prima = orologio;
        const d = CONF.dettagliEvento(W);
        esigi(d.differita === true && CONF.dettagliEvento('Milano 26 Febbraio 2027 - Iscrizione').differita === false && CONF.dettagliEvento(PAGINA).differita === false,
            'il webinar ha la differita; Milano e Napoli no');
        esigi(!CONF.concluso(d) && !CONF.inDifferita(d, true), 'prima della fine (26 settembre): non concluso, niente differita');
        esigi(CONF.concluso(d, Date.parse('2026-12-10T17:00:00+01:00')) && !CONF.concluso(d, Date.parse('2026-12-10T16:59:00+01:00')), 'concluso dalle 17.00 del 10 dicembre');
        orologio = Date.parse('2026-12-11T10:00:00+01:00');
        try {
            esigi(CONF.inDifferita(d, true) && !CONF.inDifferita(d, false) && !CONF.inDifferita(CONF.dettagliEvento('Milano 26 Febbraio 2027 - Iscrizione'), true),
                'l\'11 dicembre: online al webinar = differita (non in sala, non a Milano)');
            // la mail con il pulsante
            const m = CONF.mailDiConferma('wd', web);
            esigi(/^Richiesta di conferma - /.test(m.subject) && m.text.indexOf('la password per guardare la differita arriva con un\'email a parte, dopo la conferma (se non è già arrivata)') >= 0
                && /Partecipazione: Online, in differita/.test(m.text) && /guarderai la differita/.test(m.html) && /Buona visione\./.test(m.html),
                'la richiesta di conferma parla della differita (password dopo la conferma, «Online, in differita», «Buona visione.»)');
            esigi(!/prima dell(’|')evento|prima dell&#39;evento|entrerai nella diretta|Ci colleghiamo insieme/.test(m.html + m.text), '...e niente «prima dell\'evento», «entrerai nella diretta», «Ci colleghiamo insieme»');
            // gli allegati: niente .ics a evento concluso
            esigi(CONF.allegatiInvito('wd', web).length === 0, 'dopo la fine nessun file .ics (e nessun PDF)');
            // la conferma: la diretta e' avvisata, l'invito parla della differita, senza agenda
            dati.set('iscrizioni/wd', Object.assign({}, web));
            const r = await CONF.conferma(db, { d: 'wd', t: NL.firmaConfermaEmail('wd') });
            esigi(r.corpo.ok && r.corpo.online === true && r.corpo.differita === true && r.corpo.invito === true, 'confermata: online, differita, invito partito');
            esigi(avvisiDiretta.length === 1 && avvisiDiretta[0].email === 'dopo@x.it', 'la diretta e\' avvisata (e\' lei che manda la password per la differita)');
            const inv = posta[0] || {};
            esigi(inv.subject === 'Indirizzo confermato - Next Generation Business, Webinar 10 Dicembre 2026' && (inv.attachments || []).length === 0
                && /la tua iscrizione per guardare la differita di Webinar 10 Dicembre 2026 è registrata/.test(inv.text)
                && /La differita si guarda con questo indirizzo email e con la password che riceverai con un'email a parte \(se non è già arrivata\)/.test(inv.text)
                && /In diretta il: Giovedì 10 dicembre 2026/.test(inv.text) && /Partecipazione: Online, in differita/.test(inv.text),
                'l\'indirizzo confermato: per la differita, senza allegati', inv.subject);
            esigi(!/calendario|Google Calendar|Outlook|Orario:|Dove:|arriverà prima|Ci colleghiamo insieme/.test(inv.text) && !/Aggiungi la giornata al calendario/.test(inv.html),
                '...senza agenda, orario, luogo ne\' «arriverà prima dell\'evento»');
            // in sala, dopo la fine (un evento con la sala e la differita non c'e', ma la regola e' quella): niente differita
            const inSala = MNGB.invitoIngresso({ nome: 'X', pagina: W, evento: d, modalita: 'presenza', differita: true }, 'https://x');
            esigi(!/differita/.test(inSala.testo), 'la differita vale solo per chi segue online');
        } finally { orologio = prima; }
    });

    await prova('Lo stato della mail vale per l\'indirizzo di adesso', async () => {
        const S = CONF.statoMail;
        const base = { email: 'nuovo@x.it' };
        esigi(S(base) === 'in-attesa', 'nessun invio: "in-attesa"');
        esigi(S(Object.assign({}, base, { mailConferma: { quando: 1, ok: true } })) === 'inviata', 'una traccia di prima, senza indirizzo: vale');
        esigi(S(Object.assign({}, base, { mailConferma: { quando: 1, ok: true, a: 'vecchio@x.it' } })) === 'in-attesa', 'partita per l\'indirizzo vecchio: per il nuovo non vale');
        esigi(S(Object.assign({}, base, { mailConferma: { quando: 1, ok: false, a: 'nuovo@x.it' } })) === 'errore', 'non partita per questo indirizzo: "errore"');
    });

    console.log('\n' + ok + ' ok, ' + ko + ' ko');
    process.exit(ko ? 1 : 0);
})();
