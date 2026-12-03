/* ============================================================
   PROVE - area-riservata/app.js, il codice nella PEC di invito
   ------------------------------------------------------------
       node prove/testo-invito-codice.prove.js

   Niente da installare e niente di finto: le funzioni che scrivono
   l'invito si ritagliano dal sorgente VERO di app.js, e da li' si
   leggono anche l'evento di Milano (EVENTI_DEF) e l'indirizzo del
   sito (SITO_PUBBLICO), cosi' la prova non collauda una copia che
   puo' divergere. Il tetto del servizio si legge dal sorgente di
   lib/iscrizione-verificata.js.

   PERCHE' ESISTONO. A Milano un codice invito vale per DUE
   iscrizioni: il servizio lo fa rispettare
   (lib/iscrizione-verificata.js, MAX_PER_CODICE) e la PEC che porta
   il codice lo deve dire. Altrimenti la regola si scopre al modulo,
   quando la terza persona dell'azienda si vede rifiutare il codice,
   e a quel punto e' una telefonata in segreteria. La lettera parte
   verso migliaia di aziende in una volta: una frase che manca, o
   che dice un numero diverso da quello del servizio, non si
   corregge dopo.

   Qui si verifica che:
     - a Milano la versione sala sia la lettera dell'esempio PEC
       approvato dallo studio, parola per parola, con il suo oggetto,
       e che il "due" delle iscrizioni sia quello del servizio;
     - con il tetto (Milano) la frase "due iscrizioni" ci sia anche
       nella versione diretta, in lettere, nel capoverso che segue il
       codice;
     - il codice resti da solo nel suo capoverso: e' quello che lo
       fa diventare il riquadro nella mail;
     - il numero scritto sull'evento sia lo stesso del servizio;
     - senza tetto (Napoli e ogni altro evento) il testo resti
       quello di prima, parola per parola;
     - il pulsante "Programma e registrazione" porti alla pagina di
       Milano e l'apertura dica sede e indirizzo;
     - il WEBINAR del 10 dicembre 2026 abbia la sua lettera: niente
       sala, il codice da solo dopo il primo capoverso, il "due" del
       servizio, le tre domande del programma, l'oggetto suo, il
       pulsante "Programma e iscrizione" verso la sua pagina, e la
       finestra non proponga la versione "diretta" (invVersioniDi);
     - gli ISCRITTI DI MILANO invitati al webinar ricevano la lettera
       scritta per loro (invitoIscritti), non la PEC alle aziende: il
       testo proposto nella mail del 20 novembre 2026, con il nome nel
       saluto, senza codice ne' "Spettabile", con il pulsante della
       pagina.
   ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');

const APP = fs.readFileSync(path.join(__dirname, '..', '..', 'area-riservata', 'app.js'), 'utf8');
const VERIFICATA = fs.readFileSync(path.join(__dirname, '..', 'lib', 'iscrizione-verificata.js'), 'utf8');

/* Il ritaglio per nome: si cerca l'inizio e si contano le parentesi fino
   alla chiusura. Lo stesso mestiere di prove/elenco-definitivo.prove.js. */
function ritaglia(apertura, apre, chiude) {
    const inizio = APP.indexOf(apertura);
    if (inizio < 0) throw new Error('non trovato in app.js: ' + apertura);
    let i = APP.indexOf(apre, inizio), aperte = 0, fine = -1;
    for (; i < APP.length; i++) {
        if (APP[i] === apre) aperte++;
        else if (APP[i] === chiude) { aperte--; if (!aperte) { fine = i + 1; break; } }
    }
    if (fine < 0) throw new Error('chiusura non trovata per: ' + apertura);
    return APP.slice(inizio, fine);
}
/* Le regex e le costanti di una riga si prendono intere: il ritaglio a
   parentesi non serve. */
function rigaDaAppJs(inizio) {
    const riga = APP.split('\n').filter(r => r.trim().indexOf(inizio) === 0);
    if (riga.length !== 1) throw new Error('in app.js non c\'e\' una sola riga che comincia con: ' + inizio);
    return riga[0].trim();
}

const pezzi = [
    rigaDaAppJs('const SITO_PUBBLICO ='),
    rigaDaAppJs('const INV_URL ='),
    ritaglia('const EVENTI_DEF = [', '[', ']') + ';',
    ritaglia('function esc(', '{', '}'),
    ritaglia('function invEtichettaUrl(', '{', '}'),
    ritaglia('function invCentrato(', '{', '}'),
    ritaglia('function invRiquadroCodice(', '{', '}'),
    ritaglia('function invPulsante(', '{', '}'),
    ritaglia('function invTestoInHtml(', '{', '}'),
    ritaglia('function invAperturaInvito(', '{', '}'),
    ritaglia('function invPaginaEvento(', '{', '}'),
    ritaglia('function invIscrizioniPerCodice(', '{', '}'),
    ritaglia('function invInLettere(', '{', '}'),
    ritaglia('function invParagrafoCodice(', '{', '}'),
    ritaglia('function invTestoSala(', '{', '}'),
    ritaglia('function invTestoDiretta(', '{', '}'),
    ritaglia('const INV_CAMPAGNE = [', '[', ']') + ';',
    ritaglia('function campagnaDef(', '{', '}'),
    ritaglia('const INV_VERSIONI = [', '[', ']') + ';',
    ritaglia('function versioneDef(', '{', '}'),
    ritaglia('function invVersionePredefinita(', '{', '}'),
    ritaglia('function invVersioniDi(', '{', '}'),
    ritaglia('function invOggettoPredefinito(', '{', '}'),
    ritaglia('function invLetteraIscritti(', '{', '}'),
    ritaglia('function invTestoIscritti(', '{', '}'),
    // la campagna aperta nella finestra: qui quella degli inviti
    'let _invCampagna = \'invito\';'
].join('\n');
const APPJS = new Function(pezzi + '\nreturn {'
    + ' EVENTI_DEF, SITO_PUBBLICO, invTestoSala, invTestoDiretta, invTestoInHtml,'
    + ' invParagrafoCodice, invIscrizioniPerCodice, invInLettere, invOggettoPredefinito,'
    + ' invVersionePredefinita, invVersioniDi, INV_VERSIONI, invLetteraIscritti, invTestoIscritti };')();

let ok = 0, ko = 0;
function esigi(cond, cosa, extra) {
    if (cond) { ok++; console.log('  verde  ' + cosa); }
    else { ko++; console.log('  ROSSO  ' + cosa + (extra ? '   ' + extra : '')); }
}
const prove = [];
function prova(titolo, fn) { prove.push({ titolo: titolo, fn: fn }); }

const capoversi = t => String(t).split('\n\n');
const MILANO = APPJS.EVENTI_DEF.find(e => e.id === 'milano-2027-02-26');
const NAPOLI = APPJS.EVENTI_DEF.find(e => e.id === 'napoli-2026-10-02');
/* Un evento qualunque, senza tetto e senza niente di suo: il caso di
   Verona e Roma, e di ogni evento futuro che non lo fissi. */
const QUALUNQUE = { id: 'x', titolo: 'Torino', quando: '1 marzo 2027', luogo: 'Lingotto', urlPagina: '/torino/' };

/* Le frasi di prima, copiate dal testo com'era: sono quelle che a ogni
   evento senza tetto devono arrivare uguali. */
const VECCHIO_SALA = 'Il codice è nominativo, vale per la sola azienda a cui questo messaggio è indirizzato '
    + 'e va indicato nel modulo di registrazione, nel campo dedicato: è quello che ci permette '
    + 'di riconoscere le aziende selezionate e di tenere il posto riservato.';
const VECCHIO_DIRETTA = 'Il codice è nominativo, vale per la sola azienda a cui questo messaggio è indirizzato e va '
    + 'indicato nel modulo di iscrizione, nel campo dedicato: è quello che ci permette di riconoscere '
    + 'le aziende selezionate e di darVi la precedenza sulla lista d\'attesa per la sala.';
const DUE_SALA = 'Lo stesso codice consente al massimo due iscrizioni: possono utilizzarlo fino a due persone '
    + 'della Vostra azienda, ciascuna registrandosi con il proprio nome, il proprio indirizzo email e il '
    + 'proprio numero di cellulare.';
const DUE_DIRETTA = DUE_SALA.replace('registrandosi', 'iscrivendosi');

/* ------------------------------------------------------------
   MILANO: IL CODICE VALE PER DUE ISCRIZIONI
   ------------------------------------------------------------ */

prova('L evento di Milano e il servizio dicono lo stesso numero', () => {
    esigi(!!MILANO, 'Milano c e in EVENTI_DEF');
    const m = /const MAX_PER_CODICE = (\d+);/.exec(VERIFICATA);
    esigi(!!m, 'il servizio fissa MAX_PER_CODICE');
    esigi(m && MILANO.iscrizioniPerCodice === Number(m[1]),
        'iscrizioniPerCodice di Milano = MAX_PER_CODICE del servizio', MILANO.iscrizioniPerCodice + ' / ' + (m && m[1]));
});

/* LA LETTERA DI MILANO COME NELL'ESEMPIO. Copiata a parte dal PDF
   dell'esempio PEC approvato (Invito_PEC_Milano_2027_esempio_7): se
   qualcuno ritocca la lettera in app.js senza volerlo, qui diventa rosso.
   I capoversi sono questi e in quest'ordine; {ragione_sociale} e
   {codice} li mette il servizio, azienda per azienda. */
const LETTERA_MILANO = [
    'Alla cortese attenzione del Legale Rappresentante e del Direttore Amministrativo e Finanziario',
    'Spettabile {ragione_sociale},',
    'abbiamo il piacere di invitarVi a Next Generation Business, convegno nazionale dedicato alle imprese, che si terrà venerdì 26 febbraio 2027 presso l\'Excelsior Hotel Gallia, Piazza Duca d\'Aosta 9, Milano. L\'invito è riservato: alla Vostra azienda è assegnato il seguente codice di accesso, da indicare nel modulo di registrazione.',
    '{codice}',
    'Accesso al credito, finanziamento degli investimenti, apertura ai mercati esteri e impiego dell\'intelligenza artificiale sono oggi passaggi decisivi per lo sviluppo di un\'impresa, e ciascuno richiede competenze specifiche e interlocutori qualificati. Il convegno offre un\'occasione di approfondimento su questi temi e di confronto diretto con chi se ne occupa.',
    'Ai lavori prenderanno parte i rappresentanti delle principali istituzioni, che saranno indicati nel programma dei lavori.',
    'La mattina sarà dedicata alla solidità e all\'affidabilità dell\'impresa nei confronti delle banche e di tutti i soggetti con cui entra in relazione. Esperti di riconosciuta competenza illustreranno come organizzazione aziendale, adeguati assetti organizzativi, amministrativi e contabili, controllo di gestione e prevenzione dei rischi concorrano a rafforzare il merito creditizio e a sostenere i progetti di crescita.',
    'Al termine dei lavori i partecipanti sono invitati a una colazione di lavoro, occasione di dialogo con i relatori, i professionisti presenti e gli altri imprenditori.',
    'Il pomeriggio, dalle 14:30 alle 18:00, è dedicato agli incontri individuali sui temi del convegno e su ulteriori ambiti: finanza agevolata, internazionalizzazione, intelligenza artificiale, sicurezza informatica, sostenibilità e certificazioni, nonché marchi, brevetti e tutela della proprietà industriale. Nelle prossime settimane riceverete, all\'indirizzo email indicato in fase di registrazione, il programma dei lavori e l\'invito agli incontri individuali. L\'iniziativa è promossa da Revilaw S.p.A., con il contributo di professionisti e partner specializzati nelle diverse aree della consulenza d\'impresa.',
    'Il codice di accesso è nominativo, valido solamente per la Vostra azienda e consente al massimo due iscrizioni: possono quindi utilizzarlo fino a due delegati, ciascuno registrandosi con il proprio nominativo e recapiti personali (email e numero di cellulare).',
    'La partecipazione è gratuita e i posti disponibili sono 300: Vi invitiamo pertanto a registrarVi per tempo. Le informazioni sulla giornata e il modulo di registrazione sono disponibili qui:',
    'https://nextgenerationbusiness.it/milano_febbraio_2027/',
    'Nell\'auspicio di poterVi accogliere a Milano, restiamo a disposizione per ogni informazione e porgiamo i nostri più cordiali saluti.'
];

prova('Versione sala di Milano: la lettera dell esempio PEC, parola per parola', () => {
    const p = capoversi(APPJS.invTestoSala(MILANO));
    esigi(p.length === LETTERA_MILANO.length, 'lo stesso numero di capoversi', p.length + ' / ' + LETTERA_MILANO.length);
    LETTERA_MILANO.forEach((atteso, k) => esigi(p[k] === atteso, 'capoverso ' + (k + 1) + ' come nell esempio', p[k]));
    esigi(p.filter(x => x.indexOf('{codice}') >= 0).length === 1 && p[3] === '{codice}', 'il codice da solo, subito dopo il primo capoverso');
    esigi(!/\n\n\n|^\s|\s$/.test(APPJS.invTestoSala(MILANO)), 'nessuna riga vuota doppia, niente spazi in testa o in coda');
});

prova('Milano: il "due" della lettera e quello del servizio', () => {
    const n = APPJS.invInLettere(MILANO.iscrizioniPerCodice);
    const p = capoversi(APPJS.invTestoSala(MILANO));
    const frase = p.find(x => /consente al massimo/.test(x)) || '';
    esigi(frase.indexOf('consente al massimo ' + n + ' iscrizioni: possono quindi utilizzarlo fino a ' + n + ' delegati') >= 0,
        'la frase dice "' + n + ' iscrizioni" e "' + n + ' delegati", come iscrizioniPerCodice', frase);
    esigi(!/2 iscrizioni/.test(p.join('\n\n')), 'il numero e scritto in lettere');
});

prova('Milano: l oggetto dell esempio, solo per l invito in sala', () => {
    esigi(APPJS.invOggettoPredefinito(MILANO, 'invito', 'sala') === 'Invito - Next Generation Business, 26 febbraio 2027 - Excelsior Hotel Gallia, Milano',
        'sala: l oggetto dell esempio', APPJS.invOggettoPredefinito(MILANO, 'invito', 'sala'));
    esigi(APPJS.invOggettoPredefinito(MILANO) === APPJS.invOggettoPredefinito(MILANO, 'invito', 'sala'), 'ed e quello proposto all apertura');
    esigi(APPJS.invOggettoPredefinito(MILANO, 'invito', 'diretta') === 'Invito alla diretta online - Milano, 26 febbraio 2027 - Next Generation Business',
        'diretta: l oggetto di sempre');
    esigi(APPJS.invOggettoPredefinito(MILANO, 'sponsor') === 'Proposta di sponsorizzazione - Milano, 26 febbraio 2027 - Next Generation Business',
        'sponsor: l oggetto di sempre');
    esigi(APPJS.invOggettoPredefinito(NAPOLI, 'invito', 'sala') === 'Invito - Napoli, 2 ottobre 2026 - Next Generation Business',
        'un altro evento: l oggetto di sempre', APPJS.invOggettoPredefinito(NAPOLI, 'invito', 'sala'));
});

/* La lettera comune con il tetto: Milano ha la sua, ma un evento che fissa
   iscrizioniPerCodice senza una lettera propria (o Milano, se la sua si
   togliesse) passa da qui, e la frase delle due iscrizioni non deve sparire. */
prova('Versione sala comune con il tetto: il codice da solo, poi la frase delle due iscrizioni', () => {
    const comune = Object.assign({}, MILANO, { invito: undefined });
    const p = capoversi(APPJS.invTestoSala(comune));
    const i = p.indexOf('{codice}');
    esigi(i > 0, 'il codice sta da solo nel suo capoverso');
    esigi(p[i - 1] === 'Alla Vostra azienda è riservato il seguente codice di accesso:', 'preceduto dalla riga che lo annuncia');
    esigi(p[i + 1] === VECCHIO_SALA, 'seguito dalla spiegazione di sempre', p[i + 1]);
    esigi(p[i + 2] === DUE_SALA, 'e subito dopo la frase delle due iscrizioni', p[i + 2]);
    esigi(/^La partecipazione è gratuita/.test(p[i + 3]), 'poi la lettera riprende come prima');
    esigi(APPJS.invOggettoPredefinito(comune, 'invito', 'sala') === 'Invito - Milano, 26 febbraio 2027 - Next Generation Business',
        'e l oggetto di sempre');
});

prova('Versione diretta: la stessa frase, con "iscriversi"', () => {
    const p = capoversi(APPJS.invTestoDiretta(MILANO));
    const i = p.indexOf('{codice}');
    esigi(i > 0, 'il codice sta da solo nel suo capoverso');
    esigi(p[i + 1] === VECCHIO_DIRETTA, 'seguito dalla spiegazione di sempre della diretta', p[i + 1]);
    esigi(p[i + 2] === DUE_DIRETTA, 'e dalla frase delle due iscrizioni', p[i + 2]);
    esigi(/^Nei giorni precedenti/.test(p[i + 3]), 'poi la lettera riprende come prima');
});

prova('Nella mail il codice diventa il riquadro e la frase resta un capoverso', () => {
    const html = APPJS.invTestoInHtml(APPJS.invTestoSala(MILANO));
    esigi((html.match(/Codice riservato/g) || []).length === 1, 'un riquadro "Codice riservato"');
    esigi((html.match(/\{codice\}/g) || []).length === 1, 'il segnaposto sta solo dentro il riquadro');
    esigi(html.indexOf('<p style="margin:0 0 14px;line-height:1.6;text-align:justify;-webkit-hyphens:auto;hyphens:auto;">Il codice di accesso è nominativo, valido solamente per la Vostra azienda e consente al massimo due iscrizioni') >= 0,
        'la frase delle due iscrizioni e un capoverso della lettera');
    const riga = html.indexOf('Alla cortese attenzione'), codice = html.indexOf('Codice riservato'), mattina = html.indexOf('Accesso al credito');
    esigi(/border-bottom:1px solid #E2E8F0;[^>]*>Alla cortese attenzione del Legale Rappresentante e del Direttore Amministrativo e Finanziario<\/p>/.test(html),
        'la riga dei destinatari interni ha la sua forma, in cima');
    esigi(riga >= 0 && riga < codice && codice < mattina, 'il riquadro sta fra il primo capoverso e "Accesso al credito"');
    const pulsante = html.indexOf('>Programma e registrazione</a>'), saluti = html.search(/Nell(&#39;|')auspicio/);
    esigi(pulsante > 0 && saluti > pulsante, 'il pulsante prima dei saluti');
});

prova('Il pulsante porta alla pagina di Milano, l apertura dice dove', () => {
    const atteso = 'https://nextgenerationbusiness.it/milano_febbraio_2027/';
    esigi(APPJS.SITO_PUBBLICO + MILANO.urlPagina === atteso, 'la pagina dell evento e quella di Milano');
    const t = APPJS.invTestoSala(MILANO);
    esigi(capoversi(t).indexOf(atteso) >= 0, 'l indirizzo sta da solo su una riga');
    const html = APPJS.invTestoInHtml(t);
    esigi(html.indexOf('href="' + atteso + '"') >= 0 && html.indexOf('>Programma e registrazione</a>') >= 0,
        'e diventa il pulsante "Programma e registrazione"');
    esigi(t.indexOf('venerdì 26 febbraio 2027 presso l\'Excelsior Hotel Gallia, Piazza Duca d\'Aosta 9, Milano.') >= 0,
        'l apertura dice giorno, sede e indirizzo');
    esigi(APPJS.invTestoDiretta(MILANO).indexOf('in programma il 26 febbraio 2027 presso Excelsior Hotel Gallia, Piazza Duca d\'Aosta 9, Milano.') >= 0,
        'e la versione diretta resta quella di sempre');
    esigi(capoversi(APPJS.invTestoDiretta(MILANO)).indexOf(atteso) >= 0, 'anche nella versione diretta');
});

/* ------------------------------------------------------------
   SENZA TETTO: IL TESTO DI SEMPRE
   ------------------------------------------------------------ */

prova('Un evento senza tetto riceve la lettera di prima, parola per parola', () => {
    esigi(!!NAPOLI && NAPOLI.iscrizioniPerCodice === undefined, 'Napoli non fissa un tetto');
    for (const ev of [NAPOLI, QUALUNQUE]) {
        const sala = capoversi(APPJS.invTestoSala(ev));
        const i = sala.indexOf('{codice}');
        esigi(sala[i + 1] === VECCHIO_SALA, ev.titolo + ', sala: la frase di sempre', sala[i + 1]);
        esigi(/^La partecipazione è gratuita/.test(sala[i + 2]), ev.titolo + ', sala: nessun capoverso in piu');
        const dir = capoversi(APPJS.invTestoDiretta(ev));
        const j = dir.indexOf('{codice}');
        esigi(dir[j + 1] === VECCHIO_DIRETTA, ev.titolo + ', diretta: la frase di sempre', dir[j + 1]);
        esigi(/^Nei giorni precedenti/.test(dir[j + 2]), ev.titolo + ', diretta: nessun capoverso in piu');
        esigi(!/iscrizion[ei]:/.test(sala.join(' ') + dir.join(' ')), ev.titolo + ': nessuna frase sul tetto');
    }
});

/* ------------------------------------------------------------
   IL NUMERO, COMUNQUE SIA SCRITTO
   ------------------------------------------------------------ */

prova('Il tetto si legge con prudenza e si scrive in lettere', () => {
    const n = v => APPJS.invIscrizioniPerCodice({ iscrizioniPerCodice: v });
    esigi(n(2) === 2 && n('2') === 2, 'due, anche scritto come testo');
    esigi(n(undefined) === 0 && n(0) === 0 && n(-1) === 0 && n('tanti') === 0 && APPJS.invIscrizioniPerCodice(null) === 0,
        'mancante, zero, negativo o non numerico: nessun tetto');
    esigi(n(2.7) === 2, 'un decimale si arrotonda per difetto');
    esigi(APPJS.invInLettere(2) === 'due' && APPJS.invInLettere(10) === 'dieci' && APPJS.invInLettere(12) === '12',
        'fino a dieci in lettere, poi in cifre');
});

prova('Una sola iscrizione, o piu di due: la frase si adatta', () => {
    const uno = capoversi(APPJS.invParagrafoCodice(Object.assign({}, MILANO, { iscrizioniPerCodice: 1 }), 'sala'));
    esigi(uno.some(x => x.indexOf('Il codice consente una sola iscrizione: può utilizzarlo una persona della Vostra azienda, registrandosi') === 0),
        'uno: "una sola iscrizione", al singolare', uno.join(' | '));
    const tre = capoversi(APPJS.invParagrafoCodice(Object.assign({}, MILANO, { iscrizioniPerCodice: 3 }), 'diretta'));
    esigi(tre.some(x => x.indexOf('Lo stesso codice consente al massimo tre iscrizioni: possono utilizzarlo fino a tre persone') === 0),
        'tre: in lettere, al plurale', tre.join(' | '));
    const tutto = APPJS.invParagrafoCodice(MILANO, 'sala');
    esigi(/\n\n$/.test(tutto) && !/\n\n\n/.test(tutto), 'il blocco chiude con un solo a capo doppio, come gli altri capoversi');
    esigi(!/[–—]/.test(APPJS.invTestoSala(MILANO) + APPJS.invTestoDiretta(MILANO)), 'nessuna lineetta lunga');
});

/* ------------------------------------------------------------
   IL WEBINAR: UNA LETTERA SENZA SALA
   ------------------------------------------------------------
   Un webinar non ha una sala: la lettera comune parla di sede e di
   posti in presenza, e la versione "diretta" di una sala esaurita con
   la lista d'attesa. Nessuna delle due va bene, e il tetto per codice
   del servizio vale anche qui (le iscrizioni sono verificate). */
const WEBINAR = APPJS.EVENTI_DEF.find(e => e.id === 'webinar-2026-12-10');

prova('Il webinar e il servizio dicono lo stesso numero', () => {
    esigi(!!WEBINAR && WEBINAR.soloOnline === true, 'il webinar c e in EVENTI_DEF ed e solo online');
    const m = /const MAX_PER_CODICE = (\d+);/.exec(VERIFICATA);
    esigi(m && WEBINAR.iscrizioniPerCodice === Number(m[1]),
        'iscrizioniPerCodice del webinar = MAX_PER_CODICE del servizio', WEBINAR.iscrizioniPerCodice + ' / ' + (m && m[1]));
});

prova('La lettera del webinar: il codice subito dopo il primo capoverso, niente sala', () => {
    const t = APPJS.invTestoSala(WEBINAR);
    const p = capoversi(t);
    esigi(p[0] === 'Alla cortese attenzione del Legale Rappresentante e del Direttore Amministrativo e Finanziario', 'la riga dei destinatari interni, in cima');
    esigi(p[1] === 'Spettabile {ragione_sociale},', 'poi la ragione sociale');
    esigi(p[2].indexOf('al webinar «Come migliorare il merito creditizio. Il ruolo del bilancio, della revisione legale e degli adeguati assetti»') > 0 && /^abbiamo il piacere di invitarVi al webinar/.test(p[2]) && p[2].indexOf('giovedì 10 dicembre 2026 dalle ore 15.00 alle ore 17.00, in diretta online') >= 0,
        'il primo capoverso dice giorno, orario e che e online', p[2]);
    esigi(p.filter(x => x.indexOf('{codice}') >= 0).length === 1 && p[3] === '{codice}', 'il codice da solo, subito dopo il primo capoverso');
    esigi(!/\b(sala|in presenza|poltron|sede|posti disponibili|lista d'attesa)\b/i.test(t), 'nessuna parola da convegno in sala', t.match(/\b(sala|in presenza|poltron|sede|posti disponibili|lista d'attesa)\b/i));
    esigi(!/registra(rVi|zione)/.test(t), 'al webinar ci si iscrive, non ci si registra');
    for (const dom of ['perché un\'impresa sana può incontrare difficoltà nell\'accesso al credito',
        'in che modo un bilancio sottoposto a revisione rafforza la credibilità dell\'impresa',
        'che cosa può aspettarsi un imprenditore dal revisore, anche oltre gli obblighi di legge']) {
        esigi(t.indexOf(dom) >= 0, 'la domanda del programma: ' + dom.slice(0, 40) + '...');
    }
    esigi(t.indexOf('adeguati assetti organizzativi, amministrativi e contabili') >= 0, 'cita gli adeguati assetti, come il titolo');
    esigi(t.indexOf('codice SMS') >= 0 && t.indexOf('collegamento di conferma') >= 0, 'dice le due verifiche: SMS ed email');
    esigi(!/\n\n\n|^\s|\s$/.test(t), 'nessuna riga vuota doppia, niente spazi in testa o in coda');
    esigi(!/[–—]/.test(t), 'nessuna lineetta lunga');
});

prova('Webinar: il "due" della lettera e quello del servizio', () => {
    const n = APPJS.invInLettere(WEBINAR.iscrizioniPerCodice);
    const p = capoversi(APPJS.invTestoSala(WEBINAR));
    const frase = p.find(x => /consente al massimo/.test(x)) || '';
    esigi(frase.indexOf('consente al massimo ' + n + ' iscrizioni: possono quindi utilizzarlo fino a ' + n + ' persone, ciascuna iscrivendosi') >= 0,
        'la frase dice "' + n + ' iscrizioni" e "' + n + ' persone", come iscrizioniPerCodice', frase);
    esigi(!/2 iscrizioni/.test(p.join('\n\n')), 'il numero e scritto in lettere');
});

prova('Webinar: l oggetto suo, la pagina sua, e una versione sola', () => {
    esigi(APPJS.invOggettoPredefinito(WEBINAR) === 'Invito - Next Generation Business, webinar del 10 dicembre 2026 - Come migliorare il merito creditizio',
        'l oggetto del webinar e quello proposto all apertura', APPJS.invOggettoPredefinito(WEBINAR));
    esigi(APPJS.invVersionePredefinita(WEBINAR) === 'sala', 'la versione proposta e quella con la lettera dell evento');
    const v = APPJS.invVersioniDi(WEBINAR);
    esigi(v.length === 1 && v[0].id === 'sala', 'a un evento solo online si propone una versione sola: niente "sala esaurita"');
    esigi(APPJS.invVersioniDi(MILANO) === APPJS.INV_VERSIONI && APPJS.invVersioniDi(NAPOLI).length === 2, 'agli eventi in sala restano tutte e due');
    const atteso = 'https://nextgenerationbusiness.it/webinar_dicembre_2026/';
    const t = APPJS.invTestoSala(WEBINAR);
    const p = capoversi(t);
    esigi(p.indexOf(atteso) === p.length - 2 && /^Nell'auspicio/.test(p[p.length - 1]), 'l indirizzo della pagina da solo su una riga, prima dei saluti');
    const html = APPJS.invTestoInHtml(t);
    esigi(html.indexOf('href="' + atteso + '"') >= 0 && html.indexOf('>Programma e iscrizione</a>') >= 0 && html.indexOf('registrazione</a>') < 0,
        'e diventa il pulsante "Programma e iscrizione"');
    esigi((html.match(/Codice riservato/g) || []).length === 1 && (html.match(/\{codice\}/g) || []).length === 1, 'un riquadro "Codice riservato" con il segnaposto');
    const i = p.findIndex(x => /^! Un accesso riservato a Voi\n/.test(x));
    esigi(i > 0 && i === p.length - 4 && /non è pubblicato sul sito/.test(p[i]) && /soltanto dal pulsante qui sotto/.test(p[i]),
        'l avviso del collegamento riservato, subito prima del capoverso del pulsante', p[i]);
    const box = html.indexOf('>Un accesso riservato a Voi</div>');
    esigi(box > 0 && html.lastIndexOf('background:#FFF8E6', box) > html.indexOf('Codice riservato') && box < html.indexOf('>Programma e iscrizione</a>'),
        'nella mail diventa il riquadro in evidenza, con il titolo in grassetto, prima del pulsante');
    esigi(html.indexOf('>! ') < 0 && html.indexOf('<p style="margin:0 0 14px;line-height:1.6;text-align:justify;-webkit-hyphens:auto;hyphens:auto;">!') < 0, 'il punto esclamativo non si vede nella mail');
    esigi(APPJS.invTestoInHtml(APPJS.invTestoSala(MILANO)).indexOf('>Programma e registrazione</a>') >= 0, 'a Milano il pulsante resta "Programma e registrazione"');
});

prova('Gli iscritti di Milano invitati al webinar: la lettera scritta per loro', () => {
    const WEB = APPJS.EVENTI_DEF.find(e => e.id === 'webinar-2026-12-10');
    const l = APPJS.invLetteraIscritti(WEB, 'milano-2027-02-26');
    esigi(!!l, 'il webinar ha la lettera per gli iscritti di Milano');
    esigi(APPJS.invLetteraIscritti(WEB, 'napoli-2026-10-02') === null && APPJS.invLetteraIscritti(WEB, '') === null
        && APPJS.invLetteraIscritti(MILANO, 'webinar-2026-12-10') === null,
        'e solo quella: per chi arriva da altri eventi, o a un altro evento, nessuna lettera inventata');
    if (!l) return;
    esigi(l.oggetto === 'In attesa del Convegno di Milano, un invito al webinar del 10 dicembre', 'l oggetto e quello della mail', l.oggetto);
    const t = APPJS.invTestoIscritti(WEB, l);
    const p = capoversi(t);
    esigi(p[0] === 'Gentile {referente},', 'il saluto con il nome della persona al posto dei puntini', p[0]);
    esigi(/^la ringraziamo per la Sua iscrizione al convegno Next Generation Business del 26 febbraio a Milano\. In attesa di incontrarLa, ci fa piacere invitarLa al webinar del 10 dicembre, «Come migliorare il merito creditizio\. Il ruolo del bilancio, della revisione legale e degli adeguati assetti»\.$/.test(p[1]),
        'il primo capoverso della proposta, con "la Sua iscrizione" che vale per chiunque', p[1]);
    esigi(/^Sarà l'occasione per parlare di come un bilancio affidabile e una buona organizzazione aziendale possano contribuire a migliorare il dialogo con le banche\. Sono temi che riprenderemo e approfondiremo durante il convegno di Milano\.$/.test(p[2]),
        'il secondo, con un punto solo in fondo', p[2]);
    esigi(/giovedì 10 dicembre dalle 15\.00 alle 17\.00/.test(p[3]) && p[4] === 'https://nextgenerationbusiness.it/webinar_dicembre_2026/' && p[5] === 'Un cordiale saluto.' && p.length === 6,
        'giorno e ora, l indirizzo della pagina da solo su una riga, i saluti della proposta', JSON.stringify(p.slice(3)));
    esigi(!/\{codice\}|\{ragione_sociale\}|Spettabile|Legale Rappresentante|Vostra azienda/.test(t), 'niente codice, niente ragione sociale, niente lettera alle aziende');
    const html = APPJS.invTestoInHtml(t);
    esigi(html.indexOf('>Programma e iscrizione</a>') >= 0 && html.indexOf('Codice riservato') < 0, 'nella mail il pulsante "Programma e iscrizione" e nessun riquadro del codice');
});

console.log('\nIl codice nella PEC di invito\n');
for (const p of prove) { console.log('\n' + p.titolo); p.fn(); }
console.log('\n' + ok + ' verdi, ' + ko + ' rossi');
process.exit(ko ? 1 : 0);
