/* ============================================================
   RADAR BANDI - le esigenze di investimento raccolte dal sito
   ------------------------------------------------------------
   Il servizio gratuito della pagina /bandi/radar/: l'impresa racconta
   in un questionario breve l'investimento che ha in mente (che cosa,
   dove, per quale importo, in che tempi), i dati dell'impresa che i
   bandi guardano per primi (addetti, ricavi, polizza contro i rischi
   catastrofali, certificazioni...) e lascia i recapiti. Da quel
   momento i bandi non li segue piu' lei: li seguiamo noi, e la
   ricontattiamo quando esce l'agevolazione adatta.

   Il questionario arriva qui con l'azione 'bandi-radar' di
   api/iscrizione-nuova.js, come gli altri moduli aperti del sito
   (text/plain, freno per indirizzo IP). Come le richieste dei bandi
   (lib/richieste-bandi.js), DUE mail:
     A NOI   la richiesta completa, con "Rispondi" che scrive
             direttamente alla persona. Arriva SOLO A CHI SMISTA le
             richieste (vedi sotto), non a tutti i referenti dei bandi;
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
   (AMBITI, IMPORTI, TEMPI, REGIONI e, per l'impresa, DIMENSIONI,
   RICAVI, POLIZZE, FORME, ANZIANITA, DEMINIMIS, DURC, CERTIFICAZIONI,
   PROFILI): la pagina manda la
   chiave, il servizio accetta solo quelle che conosce e le etichette
   le mette lui, nelle mail e nell'area riservata. La prova
   (prove/radar-bandi.prove.js) controlla che la pagina e questo file
   abbiano le stesse voci.

   LO STATO DI UNA RICHIESTA lo cambia chi la segue, dall'area
   riservata (api/radar-bandi.js): nuova, presa in carico, in
   monitoraggio, evasa. Ogni cambio resta nella storia della
   richiesta, con chi l'ha fatto e quando.

   CHI SMISTA, E LE RICHIESTE RISERVATE. Una richiesta nuova non va a
   tutti: arriva per email a UNA persona sola, chi smista (il titolare
   dello studio, oppure l'indirizzo in RADAR_SMISTA), e nell'area
   riservata la vede solo lui (`daSmistare: true`). E' lui che decide:
     - RISERVATA A SE' (campo `riservata`, con il suo indirizzo): la
       vede e la lavora solo lui. Per tutti gli altri (gli altri
       amministratori, gli utenti abilitati, i collaboratori esterni e
       chi lavora a suo nome) e' come se non ci fosse: non e'
       nell'elenco, e cambiarla o cancellarla risponde "non trovata";
     - CONDIVISA: da quel momento la vede chi ha accesso alla sezione,
       e la mail della richiesta parte anche agli altri referenti dei
       bandi (BANDI_DESTINATARI meno chi smista). Parte una volta sola
       (`altriAvvisati`); se la posta non va, la richiesta e' condivisa
       lo stesso e l'inoltro lo ritenta il giro del mattino
       (lib/radar-riscontri.js).
   Finche' non ha deciso, nessun altro sa che la richiesta esiste. Anche
   gli avvisi sui bandi riconducibili (lib/radar-riscontri.js) seguono
   la stessa regola: per una richiesta riservata o ancora da smistare
   arrivano solo a lui, per una condivisa a tutti i referenti.
   Le richieste arrivate PRIMA di questa regola non hanno `daSmistare`:
   erano gia' state mandate a tutti, e restano condivise.

   I BANDI RICONDUCIBILI (`riscontri`) li scrive, una volta al giorno,
   lib/radar-riscontri.js: qui si leggono soltanto, per l'area riservata.

   IL DIARIO DEI MESSAGGI con chi ha mandato la richiesta sta in
   lib/radar-diario.js (collezione `radarDiari`, un documento per
   richiesta). Qui ne resta la sintesi, sul campo `diario` della
   richiesta (quanti messaggi, l'ultimo, chi ha letto fin dove): serve
   all'elenco dell'area riservata per dire "c'e' una risposta da
   leggere" senza caricare i messaggi. Cancellando una richiesta si
   cancella anche il suo diario.

   LA NEWSLETTER DEI BANDI. Nel questionario c'e' un riquadro a parte,
   con un consenso suo, facoltativo e mai gia' spuntato: il testo della
   casella e' lo stesso del modulo di /bandi/ (stessa versione del
   consenso, lib/newsletter-bandi.js). Chi lo spunta viene iscritto
   con la strada di sempre (doppio consenso: gli arriva la mail con il
   pulsante di conferma), e sulla richiesta resta scritto quando l'ha
   dato e su quale testo (`consensoNewsletter`). La casella "non sono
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
const { PROPRIETARIO } = require('./utente-effettivo');

const COLL = 'radarBandi';
const COLL_LIMITI = 'radarBandiLimiti';
// i diari dei messaggi con chi ha mandato la richiesta (lib/radar-diario.js): stesso identificativo della richiesta
const COLL_DIARI = 'radarDiari';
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
/* L'IMPRESA. Sono i dati che un bando guarda per primi: la classe
   dimensionale (addetti e ricavi: le soglie sono quelle europee di micro,
   piccola e media impresa), la polizza contro i rischi catastrofali (per
   molti incentivi pubblici e' un requisito di accesso), le certificazioni e
   le caratteristiche che danno punteggio o aprono bandi dedicati, gli aiuti
   "de minimis" gia' ricevuti (il tetto e' 300.000 euro in tre anni) e la
   regolarita' contributiva. Addetti, ricavi e polizza sono obbligatori; il
   resto aiuta, ma non ferma il questionario. */
const DIMENSIONI = {
    'micro': 'Meno di 10 (micro impresa)',
    'piccola': 'Da 10 a 49 (piccola impresa)',
    'media': 'Da 50 a 249 (media impresa)',
    'grande': '250 o più (grande impresa)',
    'da-costituire': 'Impresa da costituire',
    'professionista': 'Professionista o lavoratore autonomo'
};
const RICAVI = {
    'nessuno': 'Nessun bilancio ancora (impresa nuova o da costituire)',
    'fino-100': 'Fino a 100.000 €',
    '100-500': 'Da 100.000 a 500.000 €',
    '500-2000': 'Da 500.000 a 2 milioni €',
    '2000-10000': 'Da 2 a 10 milioni €',
    '10000-50000': 'Da 10 a 50 milioni €',
    'oltre-50000': 'Oltre 50 milioni €'
};
const POLIZZE = {
    'si': 'Sì, già stipulata',
    'in-corso': 'In corso di stipula',
    'no': 'No, non ancora',
    'non-dovuta': 'Non siamo tenuti (impresa agricola, professionista)',
    'non-so': 'Non so'
};
const FORME = {
    'capitali': 'Società di capitali (Srl, Spa)',
    'persone': 'Società di persone (Snc, Sas)',
    'individuale': 'Ditta individuale',
    'professionista': 'Professionista o studio',
    'cooperativa': 'Cooperativa o consorzio',
    'ente': 'Associazione o ente non profit',
    'altro': 'Altro'
};
const ANZIANITA = {
    'da-costituire': 'Ancora da costituire',
    'meno-1': 'Meno di 1 anno',
    '1-3': 'Da 1 a 3 anni',
    '3-5': 'Da 3 a 5 anni',
    'oltre-5': 'Più di 5 anni'
};
const DEMINIMIS = {
    'nessuno': 'Nessuno',
    'fino-100': 'Meno di 100.000 €',
    '100-300': 'Da 100.000 a 300.000 €',
    'oltre-300': '300.000 € o più',
    'non-so': 'Non so'
};
const DURC = {
    'regolare': 'In regola',
    'da-regolarizzare': 'Da regolarizzare',
    'non-so': 'Non so'
};
/* 'nessuna' e' una risposta, non un vuoto: distingue chi non ha certificazioni
   da chi ha saltato la domanda. Insieme a un'altra voce non ha senso, e cade. */
const CERTIFICAZIONI = {
    'iso-9001': 'ISO 9001 (qualità)',
    'iso-14001': 'ISO 14001 (ambiente)',
    'iso-45001': 'ISO 45001 (salute e sicurezza)',
    'iso-50001': 'ISO 50001 (energia)',
    'iso-27001': 'ISO/IEC 27001 (sicurezza delle informazioni)',
    'parita-genere': 'Parità di genere (UNI/PdR 125)',
    'rating-legalita': 'Rating di legalità',
    'nessuna': 'Nessuna'
};
const PROFILI = {
    'femminile': 'Impresa femminile',
    'giovanile': 'Impresa giovanile (under 35)',
    'startup-innovativa': 'Startup innovativa',
    'pmi-innovativa': 'PMI innovativa',
    'artigiana': 'Impresa artigiana',
    'agricola': 'Impresa agricola'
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
/* La partita IVA: undici cifre, con la cifra di controllo giusta (cosi' un
   numero battuto male si vede subito). Restituisce le undici cifre, oppure ''
   se non e' una partita IVA. Davanti puo' esserci "IT", in mezzo spazi e punti. */
function partitaIva(v) {
    const s = String(v == null ? '' : v).toUpperCase().replace(/[\s.\-]/g, '').replace(/^IT/, '');
    if (!/^\d{11}$/.test(s)) return '';
    let somma = 0;
    for (let i = 0; i < 10; i++) {
        let n = Number(s[i]);
        if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; }
        somma += n;
    }
    return (10 - somma % 10) % 10 === Number(s[10]) ? s : '';
}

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
        ricavi: RICAVI[r.ricavi] || '',
        polizza: POLIZZE[r.polizza] || '',
        forma: FORME[r.forma] || '',
        anni: ANZIANITA[r.anni] || '',
        deminimis: DEMINIMIS[r.deminimis] || '',
        durc: DURC[r.durc] || '',
        certificazioni: (Array.isArray(r.certificazioni) ? r.certificazioni : []).map(k => CERTIFICAZIONI[k]).filter(Boolean),
        profilo: (Array.isArray(r.profilo) ? r.profilo : []).map(k => PROFILI[k]).filter(Boolean),
        contatto: CONTATTI[r.contatto] || ''
    };
}

/* --- le due mail --- */
/* opz.soloPerTe: e' la mail di arrivo, che va solo a chi smista;
   opz.condivisa: e' l'inoltro agli altri referenti, dopo che chi smista ha
   deciso di condividerla. */
function mailInterna(r, opz) {
    opz = opz || {};
    const nota = opz.soloPerTe
        ? 'Questa richiesta è arrivata solo a te, e nell\'area riservata la vedi solo tu. Decidi lì se riservarla a te oppure condividerla con chi segue il Radar Bandi: solo in quel caso verrà inoltrata anche agli altri referenti.'
        : (opz.condivisa ? 'Questa richiesta, ricevuta il ' + quandoLeggibile(r.quando) + ', è stata condivisa con chi segue il Radar Bandi: da ora la trovi anche nell\'area riservata.' : '');
    const chi = (r.nome + ' ' + r.cognome).trim();
    const e = etichette(r);
    const riga = (k, v) => v
        ? '<tr><td style="padding:4px 12px 4px 0;color:#475569;white-space:nowrap;vertical-align:top;text-align:left;">' + esc(k) + '</td>'
        + '<td style="padding:4px 0;font-weight:600;text-align:left;">' + esc(v) + '</td></tr>'
        : '';
    const titolo = t => '<tr><td colspan="2" style="padding:14px 0 5px;font-size:11px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:#2A5A85;border-bottom:1px solid #dbe5ee;text-align:left;">' + esc(t) + '</td></tr>';
    // le certificazioni scelte dall'elenco e quelle scritte a mano, insieme
    const certificazioni = e.certificazioni.concat(r.certificazioniAltre ? [r.certificazioniAltre] : []).join('; ');
    const gruppi = [
        ['L\'investimento', [
            ['Che cosa vuole finanziare', e.ambiti.join('; ')],
            ['Importo indicativo', e.importo], ['Tempi', e.tempi], ['Dove', e.regione]
        ]],
        ['L\'impresa', [
            ['Azienda', r.azienda], ['Partita IVA', r.piva], ['Forma giuridica', e.forma], ['Attiva da', e.anni],
            ['Settore', r.settore], ['Codice ATECO', r.ateco],
            ['Addetti (ULA)', e.dimensione], ['Ricavi ultimo esercizio', e.ricavi],
            // chi non ce l'ha va avvisato per primo: per molti incentivi e' un requisito di accesso
            ['Polizza catastrofale', e.polizza + (r.polizza === 'no' ? ' (da verificare: per molti incentivi è un requisito di accesso)' : '')],
            ['Certificazioni', certificazioni], ['Caratteristiche', e.profilo.join('; ')],
            ['De minimis, ultimi tre anni', e.deminimis], ['DURC', e.durc]
        ]],
        ['Il referente', [
            ['Nome', chi], ['Ruolo', r.ruolo],
            ['Email', r.email], ['Telefono', r.telefono], ['Preferisce essere contattato', e.contatto],
            ['Newsletter dei bandi', r.newsletter === true ? 'ha dato il consenso e chiesto l\'iscrizione (deve confermare dalla mail)' : 'non richiesta'],
            ['Ricevuta il', quandoLeggibile(r.quando)]
        ]]
    ].map(g => [g[0], g[1].filter(x => x[1])]).filter(g => g[1].length);
    const dentro = '<div style="margin:0 0 6px;font-size:11px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;color:#2A5A85;text-align:left;">Radar Bandi · nuova esigenza di investimento</div>'
        + '<p style="margin:0 0 14px;text-align:left;">Un\'impresa ha compilato il questionario di Radar Bandi: da ora i bandi adatti a questo investimento vanno seguiti per lei.</p>'
        + (nota ? '<p style="margin:0 0 14px;padding:10px 14px;background-color:#FFF8E1;border-left:3px solid #C9A227;text-align:left;">' + esc(nota) + '</p>' : '')
        + '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;font-size:14px;">'
        + gruppi.map(g => titolo(g[0]) + g[1].map(x => riga(x[0], x[1])).join('')).join('') + '</table>'
        + '<p style="margin:0 0 14px;text-align:left;"><b>Descrizione dell\'operazione</b><br>' + (r.note ? esc(r.note).split('\n').join('<br>') : '<i>(nessuna descrizione)</i>') + '</p>'
        + '<p style="margin:0 0 6px;font-size:13px;color:#475569;text-align:left;">Rispondendo a questo messaggio si scrive direttamente a ' + esc(r.email) + '.</p>'
        + '<p style="margin:0;font-size:13px;color:#475569;text-align:left;">La richiesta è nell\'area riservata, sezione Radar Bandi, dove si segna se è presa in carico, in monitoraggio o evasa: <a href="' + AREA + '" style="color:#164068;">' + AREA.replace('https://', '') + '</a></p>';
    const oggetto = senzaTrattiniLunghi('Radar Bandi - ' + (r.azienda || chi) + ' - ' + (e.ambiti[0] || 'nuova esigenza') + (e.ambiti.length > 1 ? ' e altro' : ''))
        .replace(/[\r\n]+/g, ' ').slice(0, 250);
    const testoMail = ['RADAR BANDI - nuova esigenza di investimento'].concat(nota ? [nota] : []).concat([
        gruppi.map(g => g[0].toUpperCase() + '\n' + g[1].map(x => x[0] + ': ' + x[1]).join('\n')).join('\n\n'),
        'Descrizione dell\'operazione:\n' + (r.note || '(nessuna descrizione)'),
        'Rispondendo a questo messaggio si scrive direttamente a ' + r.email + '.',
        'Area riservata, sezione Radar Bandi: ' + AREA]).join('\n\n');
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
    const ricavi = scelta(RICAVI, c.ricavi);
    const polizza = scelta(POLIZZE, c.polizza);
    const forma = scelta(FORME, c.forma);
    const anni = scelta(ANZIANITA, c.anni);
    const deminimis = scelta(DEMINIMIS, c.deminimis);
    const durc = scelta(DURC, c.durc);
    // "nessuna" insieme a una certificazione vera non dice niente: resta la certificazione
    let certificazioni = scelte(CERTIFICAZIONI, c.certificazioni);
    if (certificazioni.length > 1) certificazioni = certificazioni.filter(k => k !== 'nessuna');
    const certificazioniAltre = testo(c.certificazioniAltre, 200);
    const profilo = scelte(PROFILI, c.profilo);
    const pivaScritta = testo(c.piva, 30);
    const piva = partitaIva(pivaScritta);
    const ateco = testo(c.ateco, 20).replace(/[^0-9A-Za-z. ]/g, '').trim();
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
    if (!dimensione) return no('dimensione', 'Indica quanti addetti ha l\'impresa.');
    if (!ricavi) return no('ricavi', 'Indica i ricavi dell\'ultimo esercizio, anche solo la fascia.');
    if (!polizza) return no('polizza', 'Indica se l\'impresa ha la polizza contro i rischi catastrofali.');
    // la partita IVA e' facoltativa, ma se c'e' deve essere una partita IVA
    if (pivaScritta && !piva) return no('piva', 'La partita IVA non sembra corretta: sono 11 cifre. Controllala, oppure lascia il campo vuoto.');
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
        ricavi: ricavi, polizza: polizza, forma: forma, anni: anni, piva: piva, ateco: ateco,
        certificazioni: certificazioni, certificazioniAltre: certificazioniAltre, profilo: profilo,
        deminimis: deminimis, durc: durc,
        nome: nome, cognome: cognome, azienda: azienda, ruolo: ruolo,
        email: email, telefono: telefono, contatto: contatto,
        newsletter: vuoleNewsletter,
        privacy: true, consenso: { versione: VERSIONE_CONSENSO, quando: ora },
        stato: 'nuova', storia: [{ quando: ora, stato: 'nuova', da: 'sito' }],
        notaInterna: '',
        origine: testo(c.origine, 40) || 'radar',
        // la vede solo chi smista, finche' non decide; agli altri referenti non e' ancora arrivata
        daSmistare: true, altriAvvisati: false
    };
    // il consenso alla newsletter e' un altro consenso: quando, e su quale testo
    if (vuoleNewsletter) r.consensoNewsletter = { versione: require('./newsletter-bandi').VERSIONE_CONSENSO, quando: ora };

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

    // 3) le mail: se non partono, la richiesta e' comunque salva.
    // La richiesta arriva SOLO a chi smista: agli altri referenti parte quando la condivide.
    const a = [smistatore()];
    let avvisati = 0, confermato = false;
    const trans = trasporto();
    const interna = mailInterna(r, { soloPerTe: true });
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
            // chi risponde alla ricevuta scrive a chi smista le richieste, non a noreply
            // (e non agli altri referenti: non sanno ancora che la richiesta esiste)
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

/* --- chi smista --- */
/* L'unico a cui arriva la mail di una richiesta nuova, e l'unico che la vede
   finche' non ha deciso se riservarla a se' o condividerla: il titolare dello
   studio, a meno che RADAR_SMISTA dica un altro indirizzo. */
function smistatore() {
    const v = String(process.env.RADAR_SMISTA || '').trim().toLowerCase();
    return indirizzoValido(v) ? v : PROPRIETARIO;
}
// gli altri referenti dei bandi: a loro una richiesta arriva solo quando viene condivisa
function altriDestinatari() {
    const io = smistatore();
    return RICHIESTE.destinatari().filter(d => String(d).toLowerCase() !== io);
}
/* La mail della richiesta agli ALTRI referenti: parte quando chi smista la
   condivide, una volta sola. `v` e' la richiesta com'e' in archivio.
   Risponde 'fatto', 'nessuno' (non ci sono altri referenti) o 'non-partito'
   (in quel caso `altriAvvisati` resta falso e si riprova). */
async function inoltra(rif, v) {
    const altri = altriDestinatari();
    if (!altri.length) {
        try { await rif.update({ altriAvvisati: true }); } catch (_) { /* cancellata nel frattempo */ }
        return 'nessuno';
    }
    const m = mailInterna(v, { condivisa: true });
    const trans = trasporto();
    try {
        await trans.sendMail({ from: mittente(), to: altri.join(', '), replyTo: v.email, subject: m.oggetto, html: m.html, text: m.testo });
    } catch (e) {
        console.error('Radar bandi, inoltro agli altri referenti non partito:', motivo(e));
        return 'non-partito';
    } finally {
        try { trans.close(); } catch (_) { /* niente da chiudere */ }
    }
    try { await rif.update({ altriAvvisati: true, inoltrata: Date.now(), avvisati: (Number(v.avvisati) || 0) + altri.length }); }
    catch (e) { console.warn('Radar bandi, inoltro fatto ma non segnato:', motivo(e)); }
    return 'fatto';
}

/* --- l'area riservata --- */
/* Chi vede una richiesta. Finche' e' da smistare, solo chi smista. Poi: tutti
   quelli abilitati alla sezione se e' stata condivisa, solo chi l'ha
   riservata se e' riservata. `chi` e' l'indirizzo con cui si e' entrati (non
   quello a nome del quale si lavora): una richiesta riservata non la vede
   nemmeno un collaboratore di chi l'ha riservata. */
function visibile(v, chi) {
    const io = String(chi || '').toLowerCase();
    if (v && v.daSmistare === true) return !!io && io === smistatore();
    const di = String((v && v.riservata) || '').toLowerCase();
    return !di || di === io;
}
function riscontriPerArea(v) {
    return (Array.isArray(v) ? v : []).slice(0, 30).filter(x => x && typeof x.id === 'string' && /^[a-z0-9-]{1,80}$/.test(x.id)).map(x => ({
        id: x.id, titolo: String(x.titolo || ''), ente: String(x.ente || ''), regione: String(x.regione || ''),
        stato: String(x.stato || ''), apertura: String(x.apertura || ''), chiusura: String(x.chiusura || ''),
        comuni: Array.isArray(x.comuni) ? x.comuni.map(String).slice(0, 6) : [],
        perche: Array.isArray(x.perche) ? x.perche.map(String).slice(0, 6) : [], dal: Number(x.dal) || 0
    }));
}
/* La sintesi del diario dei messaggi (lib/radar-diario.js) per chi guarda:
   quanti messaggi, l'ultimo e di chi, e se c'e' una risposta del cliente che
   `chi` non ha ancora letto. I messaggi non stanno qui: si leggono aprendo
   il diario. */
function diarioPerArea(d, chi) {
    d = d || {};
    const io = String(chi || '').toLowerCase();
    const mia = (Array.isArray(d.letture) ? d.letture : []).find(x => x && String(x.chi || '').toLowerCase() === io);
    const ultimoCliente = Number(d.ultimoCliente) || 0;
    return {
        messaggi: Number(d.messaggi) || 0, ultimo: Number(d.ultimo) || 0,
        ultimoDa: d.ultimoDa === 'cliente' ? 'cliente' : (d.ultimoDa === 'studio' ? 'studio' : ''),
        ultimoCliente: ultimoCliente,
        daLeggere: ultimoCliente > 0 && ultimoCliente > (Number(mia && mia.quando) || 0)
    };
}
/* `chi` e' l'indirizzo con cui si e' entrati: serve solo a dire se nel diario
   c'e' qualcosa che non ha ancora letto. */
function perArea(id, v, chi) {
    v = v || {};
    return {
        id: id,
        quando: Number(v.quando) || 0,
        ambiti: Array.isArray(v.ambiti) ? v.ambiti.filter(k => AMBITI[k]) : [],
        importo: String(v.importo || ''), tempi: String(v.tempi || ''), regione: String(v.regione || ''),
        dimensione: String(v.dimensione || ''), settore: String(v.settore || ''), note: String(v.note || ''),
        ricavi: String(v.ricavi || ''), polizza: String(v.polizza || ''), forma: String(v.forma || ''), anni: String(v.anni || ''),
        piva: String(v.piva || ''), ateco: String(v.ateco || ''),
        certificazioni: Array.isArray(v.certificazioni) ? v.certificazioni.filter(k => CERTIFICAZIONI[k]) : [],
        certificazioniAltre: String(v.certificazioniAltre || ''),
        profilo: Array.isArray(v.profilo) ? v.profilo.filter(k => PROFILI[k]) : [],
        deminimis: String(v.deminimis || ''), durc: String(v.durc || ''),
        nome: String(v.nome || ''), cognome: String(v.cognome || ''), azienda: String(v.azienda || ''), ruolo: String(v.ruolo || ''),
        email: String(v.email || ''), telefono: String(v.telefono || ''), contatto: String(v.contatto || ''),
        newsletter: v.newsletter === true, newsletterEsito: String(v.newsletterEsito || ''),
        newsletterConsenso: Number((v.consensoNewsletter || {}).quando) || 0,
        stato: STATI[v.stato] ? v.stato : 'nuova',
        storia: Array.isArray(v.storia) ? v.storia.slice(-MAX_STORIA) : [],
        notaInterna: String(v.notaInterna || ''),
        aggiornato: Number(v.aggiornato) || 0, aggiornatoDa: String(v.aggiornatoDa || ''),
        avvisati: Number(v.avvisati) || 0, confermato: v.confermato === true,
        // da dove e' partita: 'radar' (la pagina), 'newsletter' (il pulsante della mail)...
        origine: String(v.origine || ''),
        // da smistare: arriva solo a chi smista. Riservata: solo a chi l'ha riservata. Qui basta dire che lo e'
        daSmistare: v.daSmistare === true, smistata: Number(v.smistata) || 0,
        riservata: !!v.riservata, riservataDal: Number(v.riservataDal) || 0,
        // daInoltrare: agli altri referenti la mail della richiesta non e' ancora arrivata (parte quando la si condivide)
        daInoltrare: v.altriAvvisati === false, inoltrata: Number(v.inoltrata) || 0,
        // i bandi pubblicati riconducibili a questa richiesta (lib/radar-riscontri.js)
        riscontri: riscontriPerArea(v.riscontri), riscontriQuando: Number(v.riscontriQuando) || 0,
        // il diario dei messaggi con chi ha mandato la richiesta: qui solo la sintesi
        diario: diarioPerArea(v.diario, chi)
    };
}
/* Le richieste che `chi` puo' vedere, dalla piu' recente, con i conti per
   stato e le etichette delle risposte: l'area riservata non le riscrive. */
async function elenco(db, chi) {
    const snap = await db.collection(COLL).orderBy('quando', 'desc').limit(MAX_ELENCO).get();
    const richieste = [];
    snap.forEach(d => { const v = d.data(); if (visibile(v, chi)) richieste.push(perArea(d.id, v, chi)); });
    const conti = {};
    Object.keys(STATI).forEach(k => { conti[k] = 0; });
    richieste.forEach(r => { conti[r.stato] = (conti[r.stato] || 0) + 1; });
    return {
        richieste: richieste, conti: conti,
        etichette: {
            ambiti: AMBITI, importi: IMPORTI, tempi: TEMPI, regioni: REGIONI, dimensioni: DIMENSIONI, contatti: CONTATTI, stati: STATI,
            ricavi: RICAVI, polizze: POLIZZE, forme: FORME, anni: ANZIANITA, deminimis: DEMINIMIS, durc: DURC,
            certificazioni: CERTIFICAZIONI, profili: PROFILI
        },
        destinatari: RICHIESTE.destinatari(), pagina: PAGINA,
        // chi smista le richieste nuove, e a chi parte la mail quando ne condivide una
        smista: smistatore(), altri: altriDestinatari()
    };
}
function idValido(id) { return /^[A-Za-z0-9-]{12,80}$/.test(String(id || '')); }
/* Cambia lo stato di una richiesta e/o la nota interna. Ogni cambio di stato
   resta nella storia, con chi l'ha fatto. cambi: { stato, notaInterna }.
   `vede` e' l'indirizzo con cui si e' entrati: una richiesta riservata a un
   altro risponde "non trovata", come se non ci fosse. */
async function aggiorna(db, id, cambi, chi, vede) {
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
        if (!visibile(v, vede)) return null;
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
    return { stato: 200, corpo: { ok: true, richiesta: perArea(String(id), esito, vede) } };
}
/* Toglie una richiesta dall'archivio (una prova, un doppione, una persona che
   chiede la cancellazione dei suoi dati). Solo l'amministratore: lo decide
   api/radar-bandi.js. Con la richiesta se ne va il suo diario dei messaggi:
   da quel momento il collegamento personale del cliente non apre piu' niente. */
async function elimina(db, id, vede) {
    if (!idValido(id)) return { stato: 400, corpo: { ok: false, msg: 'Richiesta non valida.' } };
    const rif = db.collection(COLL).doc(String(id));
    const s = await rif.get();
    if (!s.exists || !visibile(s.data(), vede)) return { stato: 404, corpo: { ok: false, msg: 'Richiesta non trovata: forse è già stata cancellata.' } };
    // PRIMA il diario, POI la richiesta: se il primo passo fallisce non si e' cancellato
    // niente e si riprova; al contrario resterebbe un diario (con i suoi messaggi) senza
    // piu' la richiesta da cui lo si raggiunge per cancellarlo
    await db.collection(COLL_DIARI).doc(String(id)).delete();
    await rif.delete();
    return { stato: 200, corpo: { ok: true } };
}
/* Smista una richiesta: la riserva a `chi` (si === true) oppure la condivide
   con chi ha accesso alla sezione (si === false). Chi lo puo' fare lo decide
   api/radar-bandi.js (chi smista, entrato con il suo accesso). Quando viene
   condivisa e agli altri referenti non e' ancora arrivata, parte la mail
   della richiesta anche a loro: `inoltro` dice com'e' andata. */
async function riserva(db, id, si, chi) {
    if (!idValido(id)) return { stato: 400, corpo: { ok: false, msg: 'Richiesta non valida.' } };
    const io = testo(chi, 200).toLowerCase();
    if (!indirizzoValido(io)) return { stato: 400, corpo: { ok: false, msg: 'Utente non valido.' } };
    const rif = db.collection(COLL).doc(String(id));
    const ora = Date.now();
    const esito = await db.runTransaction(async tx => {
        const s = await tx.get(rif);
        if (!s.exists) return null;
        const v = s.data() || {};
        if (!visibile(v, io)) return null;
        const patch = si === true
            ? { riservata: io, riservataDal: Number(v.riservata ? v.riservataDal : 0) || ora }
            : { riservata: '', riservataDal: 0 };
        // la prima decisione chiude lo smistamento
        if (v.daSmistare === true) { patch.daSmistare = false; patch.smistata = ora; patch.smistataDa = io; }
        tx.set(rif, patch, { merge: true });
        return Object.assign({}, v, patch);
    });
    if (!esito) return { stato: 404, corpo: { ok: false, msg: 'Richiesta non trovata: forse è stata cancellata.' } };
    let inoltro = '';
    if (si !== true && esito.altriAvvisati === false) {
        inoltro = await inoltra(rif, esito);
        if (inoltro !== 'non-partito') { esito.altriAvvisati = true; if (inoltro === 'fatto') esito.inoltrata = Date.now(); }
    }
    return { stato: 200, corpo: { ok: true, richiesta: perArea(String(id), esito, io), inoltro: inoltro } };
}

module.exports = {
    ricevi, elenco, aggiorna, elimina, riserva, visibile, smistatore, altriDestinatari, inoltra, mailInterna, mailRicevuta, etichette, partitaIva,
    AMBITI, IMPORTI, TEMPI, DIMENSIONI, REGIONI, CONTATTI, STATI,
    RICAVI, POLIZZE, FORME, ANZIANITA, DEMINIMIS, DURC, CERTIFICAZIONI, PROFILI,
    COLL, COLL_LIMITI, COLL_DIARI, SITO, PAGINA, AREA, MAX_NOTE, MAX_AL_GIORNO,
    // per il diario dei messaggi (lib/radar-diario.js)
    perArea, idValido, testoLungo, esc, motivo, trasporto, mittente, quandoLeggibile, giornoItaliano, nomeDaSalutare
};
