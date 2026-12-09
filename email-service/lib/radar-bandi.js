/* ============================================================
   RADAR BANDI - le esigenze di investimento raccolte dal sito
   ------------------------------------------------------------
   Il servizio gratuito della pagina /bandi/radar/: l'impresa racconta
   in un questionario breve l'investimento che ha in mente (che cosa,
   dove, per quale importo, in che tempi) e lascia i recapiti. Da quel
   momento i bandi non li segue piu' lei: li seguiamo noi, e la
   ricontattiamo quando esce l'agevolazione adatta.

   Il questionario arriva qui con l'azione 'bandi-radar' di
   api/iscrizione-nuova.js, come gli altri moduli aperti del sito
   (text/plain, freno per indirizzo IP). Come le richieste dei bandi
   (lib/richieste-bandi.js), DUE mail:
     A NOI   la richiesta completa, a chi segue i bandi (gli stessi
             destinatari delle richieste: BANDI_DESTINATARI, oppure
             a.missori@emvas.tax e dott.venturasara@gmail.com), con
             "Rispondi" che scrive direttamente alla persona;
     A LORO  una ricevuta che riepiloga le SOLE risposte a scelta
             fissa (ambiti, importo, tempi, regione): sono testi
             nostri. Le note, il settore e gli altri campi liberi non
             ci sono: chi scrive l'indirizzo di un altro non deve poter
             usare il modulo per fargli arrivare un testo qualsiasi con
             il nostro nome.

   L'ORDINE CONTA: prima si scrive in archivio (collezione
   `radarBandi`), poi si spedisce. Se la posta non parte la richiesta
   c'e' lo stesso, e si vede nell'area riservata.

   LE RISPOSTE A SCELTA FISSA sono chiavi di elenchi che stanno QUI
   (AMBITI, IMPORTI, TEMPI, DIMENSIONI, REGIONI): la pagina manda la
   chiave, il servizio accetta solo quelle che conosce e le etichette
   le mette lui, nelle mail e nell'area riservata. La prova
   (prove/radar-bandi.prove.js) controlla che la pagina e questo file
   abbiano le stesse voci.

   LO STATO DI UNA RICHIESTA lo cambia chi la segue, dall'area
   riservata (api/radar-bandi.js): nuova, presa in carico, in
   monitoraggio, evasa. Ogni cambio resta nella storia della
   richiesta, con chi l'ha fatto e quando.

   LA NEWSLETTER DEI BANDI. Chi spunta la casella viene iscritto alla
   newsletter dei bandi con la strada di sempre (doppio consenso: gli
   arriva la mail con il pulsante di conferma). La casella "non sono
   un robot" e' gia' stata controllata qui, e il gettone vale una
   volta: lib/newsletter-bandi.js non lo richiede di nuovo.

   I FRENI, gli stessi delle richieste dei bandi:
     - il campo nascosto `sito` (pieno: "ok" e non succede niente);
     - il tempo `ms` (meno di tre secondi: lo si dice, e si riprova);
     - la casella di Turnstile, con l'azione 'bandi-radar';
     - tre richieste al giorno per indirizzo email (`radarBandiLimiti`);
     - il freno per indirizzo IP di iscrizione-nuova.js.
   ============================================================ */

const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { avvolgi, senzaTrattiniLunghi } = require('./mail-layout');
const CAPTCHA = require('./captcha');
const { indirizzoValido, formaPerContare } = require('./domande-sito');
const RICHIESTE = require('./richieste-bandi');

const COLL = 'radarBandi';
const COLL_LIMITI = 'radarBandiLimiti';
const SITO = 'https://nextgenerationbusiness.it';
const PAGINA = SITO + '/bandi/radar/';
const AREA = SITO + '/area-riservata/';
const VERSIONE_CONSENSO = 'radar-bandi-1';
const MAX_NOTE = 2000;
const MIN_MS = 3000;
const MAX_AL_GIORNO = 3;
const MAX_ELENCO = 1000;
const MAX_STORIA = 60;

/* Le risposte a scelta fissa: chiave (quella che manda la pagina) ed
   etichetta (quella che si legge nelle mail e nell'area riservata). */
const AMBITI = {
    'macchinari': 'Macchinari, impianti e attrezzature',
    'immobili': 'Immobili, sedi e ristrutturazioni',
    'digitale': 'Digitalizzazione, software e cybersecurity',
    'energia': 'Energia, fotovoltaico ed efficienza',
    'ricerca': 'Ricerca, sviluppo e innovazione',
    'export': 'Internazionalizzazione e fiere',
    'personale': 'Assunzioni, formazione e competenze',
    'startup': 'Avvio di una nuova impresa',
    'proprieta': 'Brevetti, marchi e certificazioni',
    'altro': 'Altro'
};
const IMPORTI = {
    'fino-50': 'Fino a 50.000 €',
    '50-200': 'Da 50.000 a 200.000 €',
    '200-500': 'Da 200.000 a 500.000 €',
    '500-2000': 'Da 500.000 a 2 milioni €',
    'oltre-2000': 'Oltre 2 milioni €',
    'da-definire': 'Da definire'
};
const TEMPI = {
    'entro-3': 'Entro 3 mesi',
    '3-6': 'Fra 3 e 6 mesi',
    '6-12': 'Fra 6 e 12 mesi',
    'oltre-12': 'Oltre 12 mesi',
    'avviato': 'Investimento già avviato'
};
const DIMENSIONI = {
    'micro': 'Micro impresa (meno di 10 addetti)',
    'piccola': 'Piccola impresa (meno di 50 addetti)',
    'media': 'Media impresa (meno di 250 addetti)',
    'grande': 'Grande impresa',
    'da-costituire': 'Impresa da costituire',
    'professionista': 'Professionista o lavoratore autonomo'
};
const REGIONI = {
    'abruzzo': 'Abruzzo', 'basilicata': 'Basilicata', 'calabria': 'Calabria', 'campania': 'Campania',
    'emilia-romagna': 'Emilia-Romagna', 'friuli-venezia-giulia': 'Friuli Venezia Giulia', 'lazio': 'Lazio',
    'liguria': 'Liguria', 'lombardia': 'Lombardia', 'marche': 'Marche', 'molise': 'Molise', 'piemonte': 'Piemonte',
    'puglia': 'Puglia', 'sardegna': 'Sardegna', 'sicilia': 'Sicilia', 'toscana': 'Toscana',
    'trentino-alto-adige': 'Trentino-Alto Adige', 'umbria': 'Umbria', 'valle-d-aosta': 'Valle d\'Aosta', 'veneto': 'Veneto',
    'piu-regioni': 'Più regioni o tutta Italia'
};
const CONTATTI = { 'email': 'Per email', 'telefono': 'Per telefono' };
/* Gli stati, nell'ordine in cui una richiesta li attraversa. */
const STATI = {
    'nuova': 'Nuova',
    'presa-in-carico': 'Presa in carico',
    'in-monitoraggio': 'In monitoraggio',
    'evasa': 'Evasa'
};

function testo(v, max) {
    return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 200);
}
// le note tengono gli a capo: sono l'unico campo scritto per essere letto
function testoLungo(v) {
    return String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ')
        .replace(/\n{4,}/g, '\n\n\n').trim();
}
function esc(x) {
    return String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]));
}
function consenso(v) {
    if (v === true || v === false) return v;
    if (v == null) return null;
    const s = String(v).trim().normalize('NFD').replace(/\p{M}/gu, '');
    return s ? /^(si|s|true|vero|1|x|yes|on)$/i.test(s) : null;
}
// una chiave di un elenco: quella, se c'e'; altrimenti niente
function scelta(elenco, v) {
    const k = String(v == null ? '' : v).trim();
    return Object.prototype.hasOwnProperty.call(elenco, k) ? k : '';
}
// piu' chiavi di un elenco, senza doppioni e nell'ordine dell'elenco
function scelte(elenco, v) {
    const arrivate = Array.isArray(v) ? v : String(v == null ? '' : v).split(',');
    const volute = {};
    arrivate.slice(0, 40).forEach(x => { const k = scelta(elenco, x); if (k) volute[k] = true; });
    return Object.keys(elenco).filter(k => volute[k]);
}
function motivo(e) { return String((e && e.message) || e || 'errore').slice(0, 200); }

function trasporto() {
    return nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 465,
        secure: (Number(process.env.SMTP_PORT) || 465) === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        // tempi massimi: la risposta al modulo non aspetta un server muto
        connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 15000, dnsTimeout: 5000
    });
}
function mittente() {
    const ind = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER;
    const nome = (process.env.SMTP_FROM_NAME || 'Revilaw S.p.A.').replace(/[\r\n]/g, ' ').slice(0, 80);
    return '"' + nome + '" <' + ind + '>';
}
function giornoItaliano(ms) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
}
function quandoLeggibile(ms) {
    const n = Number(ms);
    if (!n) return '';
    const f = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
    const p = {};
    f.formatToParts(new Date(n)).forEach(x => { p[x.type] = x.value; });
    return p.day + '/' + p.month + '/' + p.year + ' ' + p.hour + ':' + p.minute;
}

/* Il contatore per indirizzo, nella giornata italiana. Il nome del documento
   e' un'impronta: l'indirizzo non ci sta scritto. */
async function prenotaDelGiorno(db, email) {
    const rif = db.collection(COLL_LIMITI)
        .doc(crypto.createHash('sha256').update('radar|' + formaPerContare(email)).digest('hex').slice(0, 40));
    const oggi = giornoItaliano(Date.now());
    return db.runTransaction(async tx => {
        const s = await tx.get(rif);
        const d = s.exists ? (s.data() || {}) : {};
        const quante = d.giorno === oggi ? (Number(d.quante) || 0) : 0;
        if (quante >= MAX_AL_GIORNO) return false;
        tx.set(rif, { giorno: oggi, quante: quante + 1 }, { merge: true });
        return true;
    });
}

/* Le risposte con le loro etichette: servono alle mail e all'area riservata. */
function etichette(r) {
    return {
        ambiti: (r.ambiti || []).map(k => AMBITI[k] || k),
        importo: IMPORTI[r.importo] || '',
        tempi: TEMPI[r.tempi] || '',
        regione: REGIONI[r.regione] || '',
        dimensione: DIMENSIONI[r.dimensione] || '',
        contatto: CONTATTI[r.contatto] || ''
    };
}

/* --- le due mail --- */
function mailInterna(r) {
    const chi = (r.nome + ' ' + r.cognome).trim();
    const e = etichette(r);
    const riga = (k, v) => v
        ? '<tr><td style="padding:4px 12px 4px 0;color:#475569;white-space:nowrap;vertical-align:top;text-align:left;">' + esc(k) + '</td>'
        + '<td style="padding:4px 0;font-weight:600;text-align:left;">' + esc(v) + '</td></tr>'
        : '';
    const dati = [
        ['Che cosa vuole finanziare', e.ambiti.join('; ')],
        ['Importo indicativo', e.importo], ['Tempi', e.tempi], ['Dove', e.regione],
        ['Impresa', e.dimensione], ['Settore', r.settore],
        ['Nome', chi], ['Ruolo', r.ruolo], ['Azienda', r.azienda],
        ['Email', r.email], ['Telefono', r.telefono], ['Preferisce essere contattato', e.contatto],
        ['Newsletter dei bandi', r.newsletter === true ? 'ha chiesto l\'iscrizione (deve confermare dalla mail)' : 'non richiesta'],
        ['Ricevuta il', quandoLeggibile(r.quando)]
    ];
    const dentro = '<div style="margin:0 0 6px;font-size:11px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;color:#2A5A85;text-align:left;">Radar Bandi · nuova esigenza di investimento</div>'
        + '<p style="margin:0 0 14px;text-align:left;">Un\'impresa ha compilato il questionario di Radar Bandi: da ora i bandi adatti a questo investimento vanno seguiti per lei.</p>'
        + '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;font-size:14px;">'
        + dati.map(x => riga(x[0], x[1])).join('') + '</table>'
        + '<p style="margin:0 0 14px;text-align:left;"><b>Descrizione dell\'operazione</b><br>' + (r.note ? esc(r.note).split('\n').join('<br>') : '<i>(nessuna descrizione)</i>') + '</p>'
        + '<p style="margin:0 0 6px;font-size:13px;color:#475569;text-align:left;">Rispondendo a questo messaggio si scrive direttamente a ' + esc(r.email) + '.</p>'
        + '<p style="margin:0;font-size:13px;color:#475569;text-align:left;">La richiesta è nell\'area riservata, sezione Radar Bandi, dove si segna se è presa in carico, in monitoraggio o evasa: <a href="' + AREA + '" style="color:#164068;">' + AREA.replace('https://', '') + '</a></p>';
    const oggetto = senzaTrattiniLunghi('Radar Bandi - ' + (r.azienda || chi) + ' - ' + (e.ambiti[0] || 'nuova esigenza') + (e.ambiti.length > 1 ? ' e altro' : ''))
        .replace(/[\r\n]+/g, ' ').slice(0, 250);
    const testoMail = ['RADAR BANDI - nuova esigenza di investimento',
        dati.filter(x => x[1]).map(x => x[0] + ': ' + x[1]).join('\n'),
        'Descrizione dell\'operazione:\n' + (r.note || '(nessuna descrizione)'),
        'Rispondendo a questo messaggio si scrive direttamente a ' + r.email + '.',
        'Area riservata, sezione Radar Bandi: ' + AREA].join('\n\n');
    return { oggetto: oggetto, html: avvolgi(dentro), testo: senzaTrattiniLunghi(testoMail) };
}
/* Nella ricevuta, dei campi liberi resta solo il nome di battesimo, e solo
   quando sembra un nome (lettere, apostrofi e trattini, due parole al massimo). */
function nomeDaSalutare(nome) {
    const n = String(nome || '').trim().replace(/\s+/g, ' ');
    return n.length <= 30 && /^[\p{L}][\p{L}'-]*( [\p{L}][\p{L}'-]*)?$/u.test(n) ? n : '';
}
function mailRicevuta(r) {
    const nome = nomeDaSalutare(r.nome);
    const e = etichette(r);
    const riepilogo = [
        ['Investimento', e.ambiti.join('; ')], ['Importo indicativo', e.importo], ['Tempi', e.tempi], ['Dove', e.regione]
    ].filter(x => x[1]);
    const p = t => '<p style="margin:0 0 14px;text-align:left;">' + t + '</p>';
    const passi = [
        'confrontiamo ogni settimana i nuovi bandi, nazionali e regionali, con l\'investimento che ci hai descritto;',
        'quando esce un\'agevolazione adatta ti contattiamo noi, con la scheda del bando e le scadenze;',
        'se c\'è già un bando aperto che fa al caso tuo, ti scriviamo nei prossimi giorni.'
    ];
    const invito = r.newsletter === true
        ? 'Hai chiesto anche la newsletter dei bandi: ti è arrivata una seconda mail, con il pulsante per confermare l\'iscrizione.'
        : 'Se vuoi vedere anche tu i bandi appena escono, puoi iscriverti alla newsletter dei bandi: <a href="' + SITO + '/bandi/#newsletter" style="color:#164068;">' + SITO.replace('https://', '') + '/bandi</a>.';
    const html = '<div style="margin:0 0 6px;font-size:11px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;color:#2A5A85;text-align:left;">Radar Bandi · Next Generation Business</div>'
        + '<h1 style="margin:0 0 14px;font-family:Arial,Helvetica,sans-serif;font-size:22px;line-height:1.25;color:#0A2844;text-align:left;">Da ora i bandi li seguiamo noi</h1>'
        + p('Buongiorno' + (nome ? ' ' + esc(nome) : '') + ',<br>abbiamo ricevuto la tua richiesta: il tuo investimento è sul nostro radar. Il servizio è gratuito e non ti impegna a presentare domanda.')
        + (riepilogo.length
            ? '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 16px;background-color:#f0f4f8;border:1px solid #c8d8e8;border-radius:8px;"><tr><td style="padding:12px 16px;">'
            + '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="font-size:14px;">'
            + riepilogo.map(x => '<tr><td style="padding:3px 12px 3px 0;color:#475569;white-space:nowrap;vertical-align:top;text-align:left;">' + esc(x[0]) + '</td>'
                + '<td style="padding:3px 0;font-weight:600;text-align:left;">' + esc(x[1]) + '</td></tr>').join('')
            + '</table></td></tr></table>'
            : '')
        + p('<b>Che cosa succede adesso</b>')
        + '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px;font-size:15px;">'
        + passi.map((t, i) => '<tr><td style="padding:0 10px 8px 0;vertical-align:top;font-weight:bold;color:#2A5A85;text-align:left;">' + (i + 1) + '.</td>'
            + '<td style="padding:0 0 8px;text-align:left;">' + esc(t) + '</td></tr>').join('')
        + '</table>'
        + p(invito)
        + '<p style="margin:0;font-size:13px;color:#475569;text-align:left;">Per aggiungere un dettaglio o correggere la richiesta basta rispondere a questa mail. Se nei prossimi giorni non vedi i nostri messaggi, guarda anche nella cartella Spam o Posta indesiderata.</p>';
    const testoMail = [
        'DA ORA I BANDI LI SEGUIAMO NOI',
        'Buongiorno' + (nome ? ' ' + nome : '') + ',\nabbiamo ricevuto la tua richiesta: il tuo investimento è sul nostro radar. Il servizio è gratuito e non ti impegna a presentare domanda.',
        riepilogo.map(x => x[0] + ': ' + x[1]).join('\n'),
        'Che cosa succede adesso:\n' + passi.map((t, i) => (i + 1) + '. ' + t).join('\n'),
        r.newsletter === true
            ? 'Hai chiesto anche la newsletter dei bandi: ti è arrivata una seconda mail, con il pulsante per confermare l\'iscrizione.'
            : 'Se vuoi vedere anche tu i bandi appena escono, puoi iscriverti alla newsletter dei bandi: ' + SITO + '/bandi/#newsletter',
        'Per aggiungere un dettaglio o correggere la richiesta basta rispondere a questa mail. Se nei prossimi giorni non vedi i nostri messaggi, guarda anche nella cartella Spam o Posta indesiderata.'
    ].filter(Boolean).join('\n\n');
    return {
        oggetto: 'Radar Bandi: da ora i bandi li seguiamo noi - Next Generation Business',
        html: avvolgi(html),
        testo: senzaTrattiniLunghi(testoMail)
    };
}

/* --- l'arrivo di una richiesta ---
   Chiamata dall'endpoint pubblico: quello che arriva qui lo ha scritto
   chiunque. opz: { ip } per Turnstile. Restituisce { stato, corpo }. */
async function ricevi(db, corpo, opz) {
    const c = corpo || {};
    // il freno silenzioso: a un robot si risponde come a una persona
    if (testo(c.sito, 200)) return { stato: 200, corpo: { ok: true } };
    const ms = Number(c.ms);
    if (!(ms >= MIN_MS)) {
        console.warn('Radar bandi, richiesta respinta: modulo spedito dopo ' + (isFinite(ms) ? Math.round(ms) : '?') + ' ms.');
        return { stato: 400, corpo: { ok: false, msg: 'Attendi un attimo e premi di nuovo «Attiva Radar Bandi».' } };
    }
    const no = (campo, msg) => ({ stato: 400, corpo: { ok: false, campo: campo, msg: msg } });

    const ambiti = scelte(AMBITI, c.ambiti);
    const importo = scelta(IMPORTI, c.importo);
    const tempi = scelta(TEMPI, c.tempi);
    const regione = scelta(REGIONI, c.regione);
    const dimensione = scelta(DIMENSIONI, c.dimensione);
    const settore = testo(c.settore, 120);
    const note = testoLungo(c.note);
    const nome = testo(c.nome, 80);
    const cognome = testo(c.cognome, 80);
    const azienda = testo(c.azienda, 200);
    const ruolo = testo(c.ruolo, 80);
    const email = testo(c.email, 200).toLowerCase();
    const telefono = testo(c.telefono, 40);
    const contatto = scelta(CONTATTI, c.contatto) || 'email';

    if (!ambiti.length) return no('ambiti', 'Scegli almeno una voce: che cosa vuoi finanziare?');
    if (!importo) return no('importo', 'Indica l\'importo dell\'investimento, anche solo di massima.');
    if (!tempi) return no('tempi', 'Indica quando pensi di partire.');
    if (!regione) return no('regione', 'Indica dove si farà l\'investimento.');
    if (!dimensione) return no('dimensione', 'Indica la dimensione dell\'impresa.');
    if (note.length > MAX_NOTE) return no('note', 'La descrizione è troppo lunga: al massimo ' + MAX_NOTE + ' caratteri.');
    if (!nome) return no('nome', 'Scrivi il tuo nome.');
    if (!cognome) return no('cognome', 'Scrivi il tuo cognome.');
    if (!azienda) return no('azienda', 'Indica l\'azienda o lo studio.');
    if (!indirizzoValido(email)) return no('email', 'L\'indirizzo email non sembra valido: controllalo, è quello a cui ti scriviamo.');
    // il telefono e' facoltativo, ma se c'e' deve essere un numero; e chi vuole essere chiamato lo deve lasciare
    if (telefono && telefono.replace(/[^0-9]/g, '').length < 6) return no('telefono', 'Il numero di telefono non sembra completo.');
    if (contatto === 'telefono' && !telefono) return no('telefono', 'Per essere richiamato lascia un numero di telefono.');
    if (consenso(c.privacy) !== true) return no('privacy', 'Per attivare il servizio serve il consenso al trattamento dei dati personali.');

    // la casella "non sono un robot", dopo i controlli dei campi: il gettone vale una volta sola
    const cap = await CAPTCHA.verifica(c.captcha, (opz && opz.ip) || '', { azione: 'bandi-radar' });
    if (!cap.ok) {
        return {
            stato: 400, corpo: {
                ok: false, captchaKo: true,
                msg: cap.motivo === 'servizio'
                    ? 'Non riusciamo a controllare la casella «Non sono un robot»: riprova fra qualche secondo.'
                    : 'Conferma la casella «Non sono un robot», poi premi di nuovo «Attiva Radar Bandi».'
            }
        };
    }

    try {
        if (!await prenotaDelGiorno(db, email)) {
            return { stato: 429, corpo: { ok: false, msg: 'Da questo indirizzo oggi abbiamo già ricevuto più richieste: le stiamo guardando. Se vuoi aggiungere qualcosa scrivi a info@nextgenerationbusiness.it.' } };
        }
    } catch (e) {
        // il contatore non si legge: meglio una richiesta in piu' che una persa
        console.error('Radar bandi: contatore non letto:', motivo(e));
    }

    const ora = Date.now();
    const vuoleNewsletter = consenso(c.newsletter) === true;
    const r = {
        quando: ora,
        ambiti: ambiti, importo: importo, tempi: tempi, regione: regione, dimensione: dimensione,
        settore: settore, note: note,
        nome: nome, cognome: cognome, azienda: azienda, ruolo: ruolo,
        email: email, telefono: telefono, contatto: contatto,
        newsletter: vuoleNewsletter,
        privacy: true, consenso: { versione: VERSIONE_CONSENSO, quando: ora },
        stato: 'nuova', storia: [{ quando: ora, stato: 'nuova', da: 'sito' }],
        notaInterna: '',
        origine: testo(c.origine, 40) || 'radar'
    };

    // 1) in archivio, sempre e per primo
    const id = new Date(ora).toISOString().replace(/[:.]/g, '-') + '-' + crypto.randomBytes(4).toString('hex');
    const rif = db.collection(COLL).doc(id);
    try {
        await rif.set(r);
    } catch (e) {
        console.error('Radar bandi: richiesta non registrata:', motivo(e));
        return { stato: 500, corpo: { ok: false, msg: 'Non siamo riusciti a registrare la richiesta: riprova fra poco, oppure scrivi a info@nextgenerationbusiness.it.' } };
    }

    // 2) la newsletter dei bandi, per chi l'ha chiesta: doppio consenso, come dal modulo di /bandi/
    let esitoNewsletter = '';
    if (vuoleNewsletter) {
        try {
            const NB = require('./newsletter-bandi');
            const n = await NB.iscrivi(db, { nome: nome, cognome: cognome, email: email, azienda: azienda, privacy: true, ms: ms, origine: 'radar' },
                { ip: (opz && opz.ip) || '', senzaCaptcha: true });
            esitoNewsletter = n && n.corpo && n.corpo.ok ? 'richiesta' : 'non riuscita';
        } catch (e) {
            esitoNewsletter = 'non riuscita';
            console.error('Radar bandi: iscrizione alla newsletter non riuscita:', motivo(e));
        }
    }

    // 3) le mail: se non partono, la richiesta e' comunque salva
    const a = RICHIESTE.destinatari();
    let avvisati = 0, confermato = false;
    const trans = trasporto();
    const interna = mailInterna(r);
    try {
        await trans.sendMail({
            from: mittente(), to: a.join(', '),
            // "Rispondi" scrive alla persona: e' il gesto di chi la legge
            replyTo: email,
            subject: interna.oggetto, html: interna.html, text: interna.testo
        });
        avvisati = a.length;
    } catch (e) {
        console.error('Radar bandi, avviso interno non partito:', motivo(e));
    }
    const ricevuta = mailRicevuta(r);
    try {
        await trans.sendMail({
            from: mittente(), to: email,
            // chi risponde alla ricevuta scrive a chi segue i bandi, non a noreply
            replyTo: a.join(', '),
            subject: ricevuta.oggetto, html: ricevuta.html, text: ricevuta.testo
        });
        confermato = true;
    } catch (e) {
        console.error('Radar bandi, ricevuta non partita:', motivo(e));
    }
    try { trans.close(); } catch (_) { /* niente da chiudere */ }

    try { await rif.set({ avvisati: avvisati, confermato: confermato, newsletterEsito: esitoNewsletter }, { merge: true }); }
    catch (_) { /* dato di servizio */ }

    return { stato: 200, corpo: { ok: true } };
}

/* --- l'area riservata --- */
function perArea(id, v) {
    v = v || {};
    return {
        id: id,
        quando: Number(v.quando) || 0,
        ambiti: Array.isArray(v.ambiti) ? v.ambiti.filter(k => AMBITI[k]) : [],
        importo: String(v.importo || ''), tempi: String(v.tempi || ''), regione: String(v.regione || ''),
        dimensione: String(v.dimensione || ''), settore: String(v.settore || ''), note: String(v.note || ''),
        nome: String(v.nome || ''), cognome: String(v.cognome || ''), azienda: String(v.azienda || ''), ruolo: String(v.ruolo || ''),
        email: String(v.email || ''), telefono: String(v.telefono || ''), contatto: String(v.contatto || ''),
        newsletter: v.newsletter === true, newsletterEsito: String(v.newsletterEsito || ''),
        stato: STATI[v.stato] ? v.stato : 'nuova',
        storia: Array.isArray(v.storia) ? v.storia.slice(-MAX_STORIA) : [],
        notaInterna: String(v.notaInterna || ''),
        aggiornato: Number(v.aggiornato) || 0, aggiornatoDa: String(v.aggiornatoDa || ''),
        avvisati: Number(v.avvisati) || 0, confermato: v.confermato === true,
        // da dove e' partita: 'radar' (la pagina), 'newsletter' (il pulsante della mail)...
        origine: String(v.origine || '')
    };
}
/* Tutte le richieste, dalla piu' recente, con i conti per stato e le
   etichette delle risposte: l'area riservata non le riscrive. */
async function elenco(db) {
    const snap = await db.collection(COLL).orderBy('quando', 'desc').limit(MAX_ELENCO).get();
    const richieste = [];
    snap.forEach(d => { richieste.push(perArea(d.id, d.data())); });
    const conti = {};
    Object.keys(STATI).forEach(k => { conti[k] = 0; });
    richieste.forEach(r => { conti[r.stato] = (conti[r.stato] || 0) + 1; });
    return {
        richieste: richieste, conti: conti,
        etichette: { ambiti: AMBITI, importi: IMPORTI, tempi: TEMPI, regioni: REGIONI, dimensioni: DIMENSIONI, contatti: CONTATTI, stati: STATI },
        destinatari: RICHIESTE.destinatari(), pagina: PAGINA
    };
}
function idValido(id) { return /^[A-Za-z0-9-]{12,80}$/.test(String(id || '')); }
/* Cambia lo stato di una richiesta e/o la nota interna. Ogni cambio di stato
   resta nella storia, con chi l'ha fatto. cambi: { stato, notaInterna }. */
async function aggiorna(db, id, cambi, chi) {
    if (!idValido(id)) return { stato: 400, corpo: { ok: false, msg: 'Richiesta non valida.' } };
    const c = cambi || {};
    const nuovoStato = c.stato == null ? '' : String(c.stato);
    if (nuovoStato && !STATI[nuovoStato]) return { stato: 400, corpo: { ok: false, msg: 'Stato non valido.' } };
    const conNota = c.notaInterna != null;
    const nota = conNota ? testoLungo(c.notaInterna) : '';
    if (nota.length > MAX_NOTE) return { stato: 400, corpo: { ok: false, msg: 'La nota è troppo lunga: al massimo ' + MAX_NOTE + ' caratteri.' } };
    if (!nuovoStato && !conNota) return { stato: 400, corpo: { ok: false, msg: 'Niente da cambiare.' } };

    const rif = db.collection(COLL).doc(String(id));
    const ora = Date.now();
    const autore = testo(chi, 200) || 'area riservata';
    const esito = await db.runTransaction(async tx => {
        const s = await tx.get(rif);
        if (!s.exists) return null;
        const v = s.data() || {};
        const patch = { aggiornato: ora, aggiornatoDa: autore };
        const prima = STATI[v.stato] ? v.stato : 'nuova';
        if (nuovoStato && nuovoStato !== prima) {
            patch.stato = nuovoStato;
            patch.storia = (Array.isArray(v.storia) ? v.storia : []).concat([{ quando: ora, stato: nuovoStato, da: autore }]).slice(-MAX_STORIA);
        }
        if (conNota) patch.notaInterna = nota;
        tx.set(rif, patch, { merge: true });
        return Object.assign({}, v, patch);
    });
    if (!esito) return { stato: 404, corpo: { ok: false, msg: 'Richiesta non trovata: forse è stata cancellata.' } };
    return { stato: 200, corpo: { ok: true, richiesta: perArea(String(id), esito) } };
}
/* Toglie una richiesta dall'archivio (una prova, un doppione, una persona che
   chiede la cancellazione dei suoi dati). Solo l'amministratore: lo decide
   api/radar-bandi.js. */
async function elimina(db, id) {
    if (!idValido(id)) return { stato: 400, corpo: { ok: false, msg: 'Richiesta non valida.' } };
    const rif = db.collection(COLL).doc(String(id));
    const s = await rif.get();
    if (!s.exists) return { stato: 404, corpo: { ok: false, msg: 'Richiesta non trovata: forse è già stata cancellata.' } };
    await rif.delete();
    return { stato: 200, corpo: { ok: true } };
}

module.exports = {
    ricevi, elenco, aggiorna, elimina, mailInterna, mailRicevuta, etichette,
    AMBITI, IMPORTI, TEMPI, DIMENSIONI, REGIONI, CONTATTI, STATI,
    COLL, COLL_LIMITI, PAGINA, MAX_NOTE, MAX_AL_GIORNO
};
