/* ============================================================
   Circolarizzazioni via PEC: configurazione, regole e testi
   ------------------------------------------------------------
   I team di revisione mandano le lettere di circolarizzazione
   (richieste di conferma esterna, ISA Italia 505) dall'area
   riservata: una PEC per destinatario, con la lettera in PDF, e
   fino a due solleciti programmati al momento dell'invio.

   Qui c'e' solo quello che non tocca ne' la rete ne' il database:
   la casella da cui si spedisce, i limiti, le date, i controlli sui
   dati che arrivano dall'area riservata e i testi dei tre messaggi.
   Cosi' si prova riga per riga (prove/circolarizzazioni.prove.js).

   LA CASELLA E' UN'ALTRA rispetto agli inviti agli eventi
   (PEC_SMTP_*): le circolarizzazioni partono da una casella PEC
   dedicata, CIRC_PEC_*, perche' li' arrivano le risposte dei terzi,
   che sono elementi probativi della revisione e non devono
   mescolarsi con altra posta.

   ALTRE CASELLE, PER GLI INCARICHI "PER CONTO DI". In alcuni
   incarichi lo studio lavora per conto del collegio sindacale, del
   sindaco unico o di un'altra societa' di revisione: le lettere
   partono da un'altra PEC (e le risposte si leggono li'). Le caselle
   in piu' si configurano come la prima, con un numero da 2 a 9:
   CIRC_PEC2_USER, CIRC_PEC2_PASS, ... (vedi configurazione). Ogni
   incarico dice da quale casella partono le sue lettere
   (lib/circ-dati.js, committenti) e ogni lettera ricorda da quale
   e' partita: i solleciti partono dalla stessa, e le risposte si
   cercano li'.
   ============================================================ */
'use strict';

const crypto = require('crypto');

const s = v => String(v == null ? '' : v).trim();
const EMAIL_RE = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;

/* ---------- la casella ---------- */
/* Il "ponte": un proxy con indirizzo di rete ITALIANO da cui passa la
   connessione di invio (CIRC_PEC_PROXY = http://utente:password@indirizzo:porta).
   Serve perche' il gestore respinge gli invii che arrivano da un indirizzo
   estero ("554 5.7.1 Indirizzo IP bloccato temporaneamente per sospetto
   abuso"), e le funzioni girano all'estero. Il proxy vede solo una connessione
   cifrata verso il gestore: password della casella e lettere non le legge.
   Torna {} se la variabile non c'e', { errato: true } se c'e' ma non si legge,
   altrimenti { url, dove }: `dove` (indirizzo:porta, senza credenziali) e'
   l'unica cosa che esce dal servizio. */
function ponte(v) {
    const t = s(v);
    if (!t) return {};
    let u;
    try { u = new URL(t); } catch (_) { return { errato: true }; }
    if (!/^https?:$/.test(u.protocol) || !u.hostname) return { errato: true };
    return { url: t, dove: u.hostname + (u.port ? ':' + u.port : '') };
}
/* Le caselle: 'studio' e' quella di sempre (CIRC_PEC_*); 'pec2'...'pec9' le
   altre (CIRC_PEC2_*, ... CIRC_PEC9_*), con gli stessi nomi di variabile dopo
   il numero. Per le altre, CIRC_PECn_NOME e' come la casella si chiama
   nell'area riservata (per esempio "PEC del collegio sindacale di Alfa");
   host e porte, se mancano, sono quelli di Aruba; il ponte, se manca il suo
   (CIRC_PECn_PROXY), e' quello della prima casella. */
const STUDIO = 'studio';
const MAX_CASELLA = 9;
function numeroCasella(id) { const m = /^pec([2-9])$/.exec(String(id || '')); return m ? Number(m[1]) : 0; }
function idCasella(id) { return numeroCasella(id) ? String(id) : STUDIO; }
function configurazione(id) {
    const n = numeroCasella(id);
    const v = k => process.env[(n ? 'CIRC_PEC' + n + '_' : 'CIRC_PEC_') + k];
    const utente = s(v('USER'));
    const pt = ponte(n && s(v('PROXY')) ? v('PROXY') : process.env.CIRC_PEC_PROXY);
    return {
        id: n ? 'pec' + n : STUDIO,
        etichetta: n ? (s(v('NOME')).replace(/[\r\n]/g, ' ').slice(0, 80) || 'PEC ' + n) : 'PEC dello studio',
        proxy: pt.url || '', proxyDove: pt.dove || '', proxyErrato: !!pt.errato,
        utente: utente,
        password: String(v('PASS') || ''),
        // il mittente di una PEC DEVE essere la casella: il gestore rifiuta ogni altro indirizzo
        mittente: s(v('FROM_EMAIL')) || utente,
        nome: s(v('FROM_NAME') || 'Revilaw S.p.A.').replace(/[\r\n"]/g, ' ').slice(0, 80),
        smtpHost: s(v('SMTP_HOST')) || 'smtps.pec.aruba.it',
        smtpPorta: Number(v('SMTP_PORT')) || 465,
        imapHost: s(v('IMAP_HOST')) || 'imaps.pec.aruba.it',
        imapPorta: Number(v('IMAP_PORT')) || 993,
        // con la verifica in due passaggi Aruba vuole una password dedicata ai programmi di posta
        imapUtente: s(v('IMAP_USER')) || utente,
        imapPassword: String(v('IMAP_PASS') || v('PASS') || ''),
        cartella: s(v('IMAP_CARTELLA')) || 'INBOX'
    };
}
function configurato(id) {
    const c = configurazione(id);
    return !!(c.utente && c.password && c.mittente);
}
/* Tutte le caselle: quella dello studio (anche se non e' configurata) e le
   altre che hanno almeno l'indirizzo. */
function caselle() {
    const out = [configurazione(STUDIO)];
    for (let n = 2; n <= MAX_CASELLA; n++) if (s(process.env['CIRC_PEC' + n + '_USER'])) out.push(configurazione('pec' + n));
    return out;
}
/* La casella come la vede l'area riservata: niente credenziali, niente ponte. */
function casellaBreve(c) { return { id: c.id, etichetta: c.etichetta, indirizzo: c.mittente || '', configurata: !!(c.utente && c.password && c.mittente) }; }

/* ---------- i limiti ----------
   Un PDF per lettera. 5 MB bastano per una lettera firmata e passata allo
   scanner; oltre, quasi sempre e' una scansione a colori ad alta risoluzione
   che il destinatario fatica ad aprire. Il file sale a pezzi (PEZZO_BYTE)
   perche' una richiesta al servizio non puo' superare 4,5 MB e un documento
   Firestore 1 MB. */
function numero(v, predefinito, min, max) {
    const n = Number(v);
    return Number.isFinite(n) && n >= min && n <= max ? n : predefinito;
}
const LIMITI = {
    get pdfMaxByte() { return Math.round(numero(process.env.CIRC_PDF_MAX_MB, 5, 0.2, 15) * 1024 * 1024); },
    pezzoByte: 600 * 1024,
    // le risposte: un allegato piu' grande di cosi' si apre dalla casella PEC
    get rispostaMaxByte() { return Math.round(numero(process.env.CIRC_RISPOSTA_MAX_MB, 20, 1, 60) * 1024 * 1024); },
    scaricoByte: 2 * 1024 * 1024,          // quanti byte per chiamata quando si scarica un messaggio o un allegato
    get perGiro() { return Math.round(numero(process.env.CIRC_MAX_GIRO, 80, 1, 400)); },
    get perOra() { return Math.round(numero(process.env.CIRC_MAX_ORA, 400, 1, 5000)); },
    get pausaMs() { return Math.round(numero(process.env.CIRC_PAUSA_MS, 1200, 0, 10000)); },
    oraSollecito: '09:00',                  // l'ora (italiana) a cui parte un sollecito, se chi lo programma non ne indica un'altra
    // per quanti giorni, dalla preparazione della lettera, il suo PDF resta sul portale
    get pdfGiorni() { return Math.round(numero(process.env.CIRC_PDF_GIORNI, 365, 1, 3650)); },
    // per quanti giorni dall'ultima modifica una bozza non inviata (righe e PDF) resta sul portale
    get bozzaGiorni() { return Math.round(numero(process.env.CIRC_BOZZA_GIORNI, 30, 1, 365)); }
};

/* ---------- le categorie dei destinatari ----------
   Servono a tre cose: ordinare le tabelle, dire nel testo della PEC che cosa
   si chiede di confermare, e proporre la carta di lavoro giusta. `oggetto`
   completa la frase "la richiesta di conferma ...". */
const CATEGORIE = {
    banca: { nome: 'Istituti di credito', uno: 'Istituto di credito', oggetto: 'dei rapporti bancari intrattenuti con la Società (saldi, affidamenti, garanzie e firme autorizzate)' },
    finanziatore: { nome: 'Enti finanziatori', uno: 'Ente finanziatore', oggetto: 'dei finanziamenti e degli altri rapporti in essere con la Società' },
    posta: { nome: 'Amministrazione postale', uno: 'Amministrazione postale', oggetto: 'dei rapporti di conto intrattenuti con la Società' },
    leasing: { nome: 'Società di leasing', uno: 'Società di leasing', oggetto: 'dei contratti di locazione finanziaria in essere con la Società' },
    factor: { nome: 'Società di factoring', uno: 'Società di factoring', oggetto: 'dei rapporti di factoring in essere con la Società' },
    assicurazione: { nome: 'Compagnie assicurative', uno: 'Compagnia assicurativa', oggetto: 'delle coperture assicurative e dei rapporti in essere con la Società' },
    legale: { nome: 'Consulenti legali', uno: 'Consulente legale', oggetto: 'delle controversie, delle passività potenziali e dei compensi maturati' },
    fiscale: { nome: 'Consulenti fiscali', uno: 'Consulente fiscale', oggetto: 'delle posizioni fiscali, dei contenziosi e dei compensi maturati' },
    lavoro: { nome: 'Consulenti del lavoro', uno: 'Consulente del lavoro', oggetto: 'delle posizioni in materia di lavoro, dei contenziosi e dei compensi maturati' },
    depositario: { nome: 'Depositari di merci', uno: 'Depositario di merci', oggetto: 'delle merci e dei beni della Società in giacenza presso di Voi' },
    correlata: { nome: 'Parti correlate e società del gruppo', uno: 'Parte correlata o società del gruppo', oggetto: 'dei saldi e delle operazioni intercorse con la Società' },
    altro: { nome: 'Altri soggetti', uno: 'Altro soggetto', oggetto: 'delle informazioni indicate nella lettera allegata' },
    cliente: { nome: 'Clienti', uno: 'Cliente', ambito: 'clientiFornitori', saldo: true, oggetto: 'del saldo a Vostro debito nei confronti della Società' },
    fornitore: { nome: 'Fornitori', uno: 'Fornitore', ambito: 'clientiFornitori', saldo: true, oggetto: 'del saldo a Vostro credito nei confronti della Società' }
};
/* Le due aree del piano di revisione: le circolarizzazioni obbligatorie (tutti
   i soggetti dell'attestazione) e quella di clienti e fornitori (a campione).
   Ogni tipologia di lettera sta in una sola area: e' cosi' che le tabelle
   degli invii e il report escono divisi come le carte di lavoro. */
const AMBITI = { obbligatorie: 'Circolarizzazioni obbligatorie', clientiFornitori: 'Circolarizzazione clienti e fornitori' };
function ambitoDi(categoria) { return (CATEGORIE[categoria] || {}).ambito || 'obbligatorie'; }
const PASSI = ['primo', 'sollecito1', 'sollecito2'];
const NOME_PASSO = { primo: 'Invio', sollecito1: 'Primo sollecito', sollecito2: 'Secondo sollecito' };

/* ---------- per conto di chi, e chi invia ----------
   COMMITTENTE: l'incarico in cui lo studio lavora per conto di chi ha la
   revisione legale (il collegio sindacale, il sindaco unico, un'altra societa'
   di revisione). Le PEC di quell'incarico partono a suo nome.
   ESTERNI: le lettere che non mandiamo noi ma un altro soggetto (la societa' di
   revisione stessa, il collegio o il sindaco, il revisore del gruppo): si
   registrano per sapere chi le manda e quando la risposta e' arrivata, ma non
   partono dal portale. */
const TIPI_COMMITTENTE = { collegio: 'Collegio sindacale', sindaco: 'Sindaco unico', societa: 'Società di revisione', altro: 'Altro soggetto' };
const TIPI_ESTERNI = { revisione: 'La società di revisione', collegio: 'Il collegio sindacale o il sindaco', gruppo: 'Il revisore del gruppo', altro: 'Un altro soggetto' };
// i tipi per cui il nome del soggetto e' obbligatorio (per gli altri basta il tipo)
const ESTERNI_CON_NOME = ['gruppo', 'altro'];
/* Il committente come arriva dall'area riservata: { tipo, nome }. Torna null
   se non c'e', { errore } se e' sbagliato. */
function committentePulito(x) {
    if (!x || typeof x !== 'object') return null;
    const tipo = Object.prototype.hasOwnProperty.call(TIPI_COMMITTENTE, String(x.tipo)) ? String(x.tipo) : '';
    const nome = unaRiga(x.nome, 160);
    if (!tipo) return { errore: 'Scegli per conto di chi si lavora.' };
    if (nome.length < 3) return { errore: 'Scrivi il nome come deve comparire nella PEC (per esempio «Collegio sindacale di Alfa S.p.A.»).' };
    return { tipo: tipo, nome: nome };
}
/* Chi manda una lettera che non parte dal portale: { tipo, nome }. */
function esternoPulito(x) {
    if (!x || typeof x !== 'object') return null;
    const tipo = Object.prototype.hasOwnProperty.call(TIPI_ESTERNI, String(x.tipo)) ? String(x.tipo) : '';
    const nome = unaRiga(x.nome, 120);
    if (!tipo) return { errore: 'Indica chi invia la lettera.' };
    if (ESTERNI_CON_NOME.indexOf(tipo) >= 0 && nome.length < 2) return { errore: 'Scrivi il nome di chi invia la lettera (per esempio la società di revisione del gruppo).' };
    return { tipo: tipo, nome: nome };
}
function esternoDetto(e) {
    if (!e) return '';
    return e.nome || (TIPI_ESTERNI[e.tipo] || 'Un altro soggetto').replace(/^(La|Il|Un) /, m => ({ 'La ': 'la ', 'Il ': 'il ', 'Un ': 'un ' }[m])).replace(/^./, x => x.toUpperCase());
}

/* ---------- le date ----------
   Le date che scrive chi invia sono giorni di calendario italiani
   (AAAA-MM-GG): la funzione gira in UTC, quindi "oggi" e "le 9 del giorno X"
   si calcolano sul fuso di Roma, ora legale compresa. */
const RE_GIORNO = /^(\d{4})-(\d{2})-(\d{2})$/;
const RE_ORARIO = /^([01]?\d|2[0-3]):([0-5]\d)$/;
function giornoValido(g) {
    const m = RE_GIORNO.exec(String(g || ''));
    if (!m) return false;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
function partiRoma(ms) {
    const f = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Rome', hourCycle: 'h23',
        year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
    }).formatToParts(new Date(ms));
    const p = {};
    f.forEach(x => { p[x.type] = x.value; });
    return p;
}
function giornoRoma(ms) {
    const p = partiRoma(ms == null ? Date.now() : ms);
    return p.year + '-' + p.month + '-' + p.day;
}
/* Il momento (ms) in cui a Roma sono le `ore` del giorno `g`. */
/* L'istante (ms) di un giorno e di un'ora di Roma. `ore` e' un numero, oppure
   un orario "HH:MM". */
function istanteRoma(g, ore, minuti) {
    const m = RE_GIORNO.exec(String(g || ''));
    if (!m) return 0;
    const o = RE_ORARIO.exec(String(ore || ''));
    if (o) { ore = +o[1]; minuti = +o[2]; }
    const ipotesi = Date.UTC(+m[1], +m[2] - 1, +m[3], Number(ore) || 0, Number(minuti) || 0, 0);
    const p = partiRoma(ipotesi);
    const visto = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    return ipotesi - (visto - ipotesi);
}
/* L'ora di Roma di un istante, "HH:MM": per dire a che ora si riprova. */
function oraBreve(ms) {
    const p = partiRoma(Number(ms) || Date.now());
    return ('0' + (+p.hour % 24)).slice(-2) + ':' + ('0' + (+p.minute)).slice(-2);
}
function aggiungiGiorni(g, n) {
    const m = RE_GIORNO.exec(String(g || ''));
    if (!m) return '';
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + n));
    return d.toISOString().slice(0, 10);
}
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
function dataEstesa(g) {
    const m = RE_GIORNO.exec(String(g || ''));
    return m ? (+m[3]) + ' ' + MESI[+m[2] - 1] + ' ' + m[1] : '';
}
function dataBreve(g) {
    const m = RE_GIORNO.exec(String(g || ''));
    return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
}

/* ---------- il riferimento ----------
   Sei caratteri senza quelli che si confondono (0/O, 1/I/L): sta
   nell'oggetto della PEC, e chi risponde lasciando l'oggetto com'e' ci
   permette di abbinare la risposta alla richiesta anche quando arriva da un
   indirizzo diverso da quello a cui abbiamo scritto. */
const ALFABETO = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
function codiceNuovo() {
    const b = crypto.randomBytes(6);
    let c = '';
    for (let i = 0; i < 6; i++) c += ALFABETO[b[i] % ALFABETO.length];
    return 'RVL-' + c;
}
const RE_CODICE = /RVL[-\s]?([2-9A-HJKMNP-Z]{6})(?![0-9A-Z])/i;
function codiceDa(testo) {
    const m = RE_CODICE.exec(String(testo || ''));
    return m ? 'RVL-' + m[1].toUpperCase() : '';
}
/* Il Message-ID che imponiamo: il gestore lo ricopia nelle ricevute
   (X-Riferimento-Message-ID e daticert.xml), ed e' il filo che lega ogni
   ricevuta al suo invio. Il dominio e' quello della casella. */
function riferimentoNuovo(casella) {
    const dominio = String(configurazione(casella).mittente || '').split('@')[1] || 'pec.it';
    return 'circ-' + crypto.randomBytes(8).toString('hex') + '@' + dominio;
}

/* ---------- i controlli su cio' che arriva dall'area riservata ---------- */
function unaRiga(v, max) {
    return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
function nomeFile(v) {
    let n = unaRiga(v, 140).replace(/[\/\\:*?"<>|]+/g, '-');
    if (!/\.pdf$/i.test(n)) n = (n || 'lettera') + '.pdf';
    return n;
}
/* Torna { ok, dati } oppure { ok: false, msg }. `oggi` e' il giorno di Roma. */
function controllaRichiesta(b, oggi) {
    b = b || {};
    const nome = unaRiga(b.destinatario, 160);
    const pec = unaRiga(b.pec, 200).toLowerCase();
    const categoria = Object.prototype.hasOwnProperty.call(CATEGORIE, String(b.categoria)) ? String(b.categoria) : '';
    // una lettera che manda un altro soggetto: niente PEC da spedire, niente PDF ne' date
    const esterna = b.esterna ? esternoPulito(b.esterna) : null;
    if (esterna && esterna.errore) return { ok: false, msg: esterna.errore };
    if (nome.length < 2) return { ok: false, msg: 'Indica la denominazione del destinatario.' };
    if (esterna ? (pec && !EMAIL_RE.test(pec)) : !EMAIL_RE.test(pec)) return { ok: false, msg: 'L\'indirizzo PEC di ' + nome + ' non è valido.' };
    if (!categoria) return { ok: false, msg: 'Scegli il tipo di destinatario di ' + nome + '.' };
    const scadenza = String(b.scadenza || '');
    if (!esterna && (!giornoValido(scadenza) || scadenza <= oggi)) return { ok: false, msg: 'La data entro cui rispondere deve essere successiva a oggi.' };
    const bilancio = String(b.bilancio || '');
    if (!giornoValido(bilancio)) return { ok: false, msg: 'Indica la data di chiusura del bilancio.' };
    /* Il saldo da confermare (clienti e fornitori) e una nota: non servono
       all'invio, servono al report, che li riporta accanto alla lettera. Il
       saldo si scrive all'italiana ("12.345,67") o con il punto decimale. */
    let saldo = null;
    const grezzo = String(b.saldo == null ? '' : b.saldo).replace(/\s|€/g, '');
    if (grezzo) {
        const n = Number(/,/.test(grezzo) ? grezzo.replace(/\./g, '').replace(',', '.') : grezzo);
        if (!Number.isFinite(n) || Math.abs(n) > 1e12) return { ok: false, msg: 'Il saldo di ' + nome + ' non è un numero.' };
        saldo = Math.round(n * 100) / 100;
    }
    const nota = unaRiga(b.nota, 200);
    if (esterna) {
        return {
            ok: true,
            dati: { destinatario: nome, pec: pec, categoria: categoria, scadenza: '', bilancio: bilancio, saldo: saldo, nota: nota, sollecito1: null, sollecito2: null, allegato: null, esterna: esterna }
        };
    }

    const sollecito = (x, etichetta, dopo) => {
        if (!x || !x.data) return { ok: true, dati: null };
        const data = String(x.data), entro = String(x.scadenza || '');
        if (!giornoValido(data) || data <= dopo.giorno) return { ok: false, msg: 'La data del ' + etichetta + ' deve essere successiva ' + dopo.a + '.' };
        if (!giornoValido(entro) || entro <= data) return { ok: false, msg: 'Nel ' + etichetta + ' la data entro cui rispondere deve essere successiva alla data del sollecito.' };
        const quando = orarioValido(x.ora);
        if (quando === null) return { ok: false, msg: 'L\'orario del ' + etichetta + ' non è valido (per esempio 09:00).' };
        return { ok: true, dati: { data: data, ora: quando, scadenza: entro } };
    };
    const s1 = sollecito(b.sollecito1, 'primo sollecito', { giorno: oggi, a: 'a oggi' });
    if (!s1.ok) return s1;
    if (!s1.dati && b.sollecito2 && b.sollecito2.data) return { ok: false, msg: 'Il secondo sollecito si può programmare solo insieme al primo.' };
    const s2 = sollecito(b.sollecito2, 'secondo sollecito', { giorno: s1.dati ? s1.dati.data : oggi, a: 'al primo sollecito' });
    if (!s2.ok) return s2;

    const dimensione = Math.round(Number(b.allegatoDimensione) || 0);
    if (!(dimensione > 0)) return { ok: false, msg: 'Allega la lettera in PDF per ' + nome + '.' };
    if (dimensione > LIMITI.pdfMaxByte) {
        return { ok: false, msg: 'Il PDF per ' + nome + ' supera ' + megabyte(LIMITI.pdfMaxByte) + ': riducilo (per esempio con una scansione in bianco e nero a 150 dpi).' };
    }
    return {
        ok: true,
        dati: {
            destinatario: nome, pec: pec, categoria: categoria, scadenza: scadenza, bilancio: bilancio, saldo: saldo, nota: nota,
            sollecito1: s1.dati, sollecito2: s2.dati,
            allegato: { nome: nomeFile(b.allegatoNome), dimensione: dimensione, pezzi: Math.ceil(dimensione / LIMITI.pezzoByte) }
        }
    };
}
/* L'orario di un sollecito: "HH:MM" di Roma. Vuoto vale l'orario di sempre
   (le 9:00); null se non e' un orario. */
function orarioValido(v) {
    const t = String(v == null ? '' : v).trim();
    if (!t) return LIMITI.oraSollecito;
    const m = RE_ORARIO.exec(t);
    return m ? ('0' + (+m[1])).slice(-2) + ':' + m[2] : null;
}
function megabyte(n) {
    const mb = n / (1024 * 1024);
    return (mb >= 10 ? Math.round(mb) : Math.round(mb * 10) / 10).toString().replace('.', ',') + ' MB';
}

/* ============================================================
   I TESTI
   Tre messaggi diversi: la richiesta, il primo sollecito (cortese:
   puo' essere sfuggita) e il secondo (fermo: dice che cosa succede
   se la risposta non arriva). Tutti portano il riferimento
   nell'oggetto e la data entro cui rispondere scelta da chi invia.
   ============================================================ */
function esc(x) {
    return String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function oggetto(passo, d) {
    const base = 'Richiesta di conferma esterna - Revisione legale di ' + unaRiga(d.cliente, 110) + ' - rif. ' + d.codice;
    if (passo === 'sollecito1') return 'SOLLECITO - ' + base;
    if (passo === 'sollecito2') return 'SECONDO SOLLECITO - ' + base;
    return base;
}
/* I paragrafi del messaggio, uno per voce: da qui nascono sia l'HTML sia il
   testo semplice, cosi' le due versioni non possono dire cose diverse.
   `d`: { cliente, destinatario, categoria, bilancio, scadenza (quella del
   passo), codice, casella, inviatoIl (giorno della prima PEC), scadenzaPrima,
   sollecito1Il }. */
/* L'autorizzazione della societa' (lib/circ-autorizzazioni.js) in una frase:
   con la nuova procedura il cliente firma una sola lettera di autorizzazione,
   allegata a ogni PEC, al posto delle singole lettere. */
const RUOLI_FIRMA = { legale: 'legale rappresentante', procuratore: 'procuratore' };
function fraseAutorizzazione(d) {
    const a = d.autorizzazione;
    const giorno = dataEstesa(a.data);
    // "dell'8 gennaio", "dell'11 marzo"; "del 5 gennaio"
    return 'Alleghiamo inoltre l\'autorizzazione ' + (/^(8|11) /.test(giorno) ? 'dell\'' : 'del ') + giorno + ', sottoscritta da ' + unaRiga(a.firmatario, 120)
        + ' in qualità di ' + (RUOLI_FIRMA[a.ruolo] || RUOLI_FIRMA.legale) + ', con cui la Società fa propria la presente richiesta e Vi autorizza a fornire le informazioni richieste direttamente '
        // negli incarichi "per conto di": al soggetto incaricato della revisione legale, con il suo nome
        + (d.committente ? 'al soggetto incaricato della revisione legale (' + firmatario(d).replace(/\.+$/, '') + ')' : 'a ' + firmatario(d).replace(/\.+$/, '')) + '.';
}
function paragrafi(passo, d) {
    const cat = CATEGORIE[d.categoria] || CATEGORIE.altro;
    const cliente = unaRiga(d.cliente, 160), bilancio = dataEstesa(d.bilancio), entro = dataEstesa(d.scadenza);
    const p = [];
    if (passo === 'primo' && d.committente) {
        /* Per conto di chi ha la revisione legale: la PEC parte dalla sua
           casella e parla a suo nome. Il nome non entra nella frase (non si sa
           se e' "il collegio", "la societa'"...): sta in testa e in firma. */
        p.push('Nell\'ambito della revisione legale del bilancio di ' + cliente + ' al ' + bilancio + ' e delle procedure previste dal principio ISA Italia 505 (Conferme esterne), Vi trasmettiamo in allegato, in nome e per conto della Società, la richiesta di conferma ' + cat.oggetto + '.');
        if (d.autorizzazione) p.push(fraseAutorizzazione(d));
    } else if (passo === 'primo') {
        p.push('Revilaw S.p.A. è la società incaricata della revisione legale del bilancio di ' + cliente + ' al ' + bilancio + '.');
        p.push('Nell\'ambito delle procedure di revisione previste dal principio ISA Italia 505 (Conferme esterne), Vi trasmettiamo in allegato, in nome e per conto della Società, la richiesta di conferma ' + cat.oggetto + '.');
        if (d.autorizzazione) p.push(fraseAutorizzazione(d));
    } else if (passo === 'sollecito1') {
        p.push('in data ' + dataEstesa(d.inviatoIl) + ' Vi abbiamo trasmesso a mezzo PEC, in nome e per conto di ' + cliente + ', la richiesta di conferma ' + cat.oggetto + ', nell\'ambito della revisione legale del bilancio al ' + bilancio + '.');
        p.push('Ad oggi non ci risulta pervenuta la Vostra risposta' + (d.scadenzaPrima ? ', attesa entro il ' + dataEstesa(d.scadenzaPrima) : '') + '. Poiché la richiesta potrebbe esserVi sfuggita, Vi alleghiamo nuovamente la lettera' + (d.autorizzazione ? ', con l\'autorizzazione della Società' : '') + '.');
    } else {
        p.push('facciamo seguito alla richiesta di conferma ' + cat.oggetto + ' trasmessa a mezzo PEC in data ' + dataEstesa(d.inviatoIl)
            + (d.sollecito1Il ? ' e al sollecito del ' + dataEstesa(d.sollecito1Il) : '') + ', in nome e per conto di ' + cliente + ', rimasti ad oggi senza riscontro.');
        p.push('La Vostra conferma è un elemento necessario per completare la revisione legale del bilancio al ' + bilancio + ': in mancanza di risposta dovremo ricorrere a procedure alternative e informarne la Società. Vi alleghiamo ancora una volta la lettera' + (d.autorizzazione ? ', con l\'autorizzazione della Società' : '') + '.');
    }
    return p;
}
function istruzioni(passo, d) {
    return {
        entro: passo === 'primo'
            ? 'Vi chiediamo di rispondere entro il ' + dataEstesa(d.scadenza) + '.'
            : (passo === 'sollecito1'
                ? 'Vi chiediamo cortesemente di rispondere entro il ' + dataEstesa(d.scadenza) + '.'
                : 'Vi invitiamo a rispondere entro e non oltre il ' + dataEstesa(d.scadenza) + '.'),
        come: [
            'a mezzo PEC, rispondendo direttamente a questo messaggio (' + d.casella + ');',
        ].concat(d.rispondiAnche ? [
            // l'indirizzo in piu' indicato per l'incarico (per esempio l'organo di controllo di un gruppo)
            'inviandola anche all\'indirizzo ' + unaRiga(d.rispondiAnche, 200) + ';'
        ] : []).concat([
            'lasciando invariato l\'oggetto: contiene il riferimento ' + d.codice + ', che ci permette di abbinare la Vostra risposta alla richiesta;',
            'allegando la lettera compilata e firmata, in formato PDF.'
        ]),
        perche: d.committente
            ? 'La risposta va inviata direttamente al soggetto incaricato della revisione legale (' + unaRiga(d.committente.nome, 160) + ') e non alla Società: è questo che ne garantisce l\'attendibilità come elemento probativo ai fini della revisione.'
            : 'La risposta va inviata direttamente a Revilaw S.p.A. e non alla Società: è questo che ne garantisce l\'attendibilità come elemento probativo ai fini della revisione.',
        gia: passo === 'primo' ? '' : 'Se nel frattempo avete già risposto, Vi preghiamo di non tenere conto di questo messaggio.'
    };
}
const SALUTO = 'RingraziandoVi per la collaborazione, porgiamo distinti saluti.';
// chi firma: Revilaw, oppure chi ha la revisione legale se si lavora per conto suo
function firmatario(d) { return d.committente ? unaRiga(d.committente.nome, 160) : 'Revilaw S.p.A.'; }

function testoSemplice(passo, d) {
    const i = istruzioni(passo, d), par = paragrafi(passo, d);
    const apertura = passo === 'primo' ? 'Spett.le ' + d.destinatario + ',' : 'Spett.le ' + d.destinatario + ',';
    return [
        'Società sottoposta a revisione legale: ' + d.cliente,
        d.committente ? 'Soggetto incaricato della revisione legale: ' + firmatario(d) : null,
        'Riferimento: ' + d.codice,
        '',
        apertura,
        '',
        par.join('\n\n'),
        '',
        i.entro + ' La risposta va inviata:',
        i.come.map(x => '- ' + x).join('\n'),
        '',
        i.perche,
        i.gia ? '\n' + i.gia : '',
        '',
        SALUTO,
        '',
        firmatario(d)
    ].concat(d.committente ? [] : ['Società di revisione legale', 'www.revilaw.it']).filter(x => x !== null).join('\n').replace(/\n{3,}/g, '\n\n');
}

/* HTML a tabelle e stili in linea (i client PEC sono webmail vecchie e
   Outlook), nessuna immagine: molte caselle PEC le bloccano, e il messaggio
   deve leggersi per intero anche cosi'. */
function html(passo, d) {
    const i = istruzioni(passo, d), par = paragrafi(passo, d);
    const F = 'font-family:Arial,Helvetica,sans-serif;';
    const P = 'margin:0 0 14px;' + F + 'font-size:15px;line-height:1.6;color:#1E293B;text-align:justify;';
    const fascia = passo === 'primo' ? '' : '<tr><td style="background-color:' + (passo === 'sollecito1' ? '#FEF3C7' : '#FDE2E1') + ';padding:9px 28px;' + F
        + 'font-size:12px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:' + (passo === 'sollecito1' ? '#7A5200' : '#8F1D15') + ';">'
        + esc(NOME_PASSO[passo]) + '</td></tr>';
    return '<!doctype html>\n<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
        + '<title>' + esc(oggetto(passo, d)) + '</title></head>'
        + '<body style="margin:0;padding:0;background-color:#F1F5F9;">'
        + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F1F5F9;"><tr><td align="center" style="padding:24px 12px;">'
        + '<table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0" style="width:640px;max-width:640px;background-color:#ffffff;border:1px solid #E2E8F0;">'
        + '<tr><td style="background-color:#0A2844;padding:20px 28px;' + F + 'color:#ffffff;">'
        + (d.committente
            ? '<div style="font-size:18px;font-weight:bold;letter-spacing:.3px;">' + esc(firmatario(d)) + '</div>'
            + '<div style="font-size:12px;color:#B6CCE0;letter-spacing:1px;text-transform:uppercase;margin-top:3px;">Revisione legale</div></td></tr>'
            : '<div style="font-size:19px;font-weight:bold;letter-spacing:.5px;">REVILAW S.p.A.</div>'
            + '<div style="font-size:12px;color:#B6CCE0;letter-spacing:1px;text-transform:uppercase;margin-top:3px;">Società di revisione legale</div></td></tr>')
        + fascia
        + '<tr><td style="padding:26px 28px 8px;">'
        + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;"><tr>'
        + '<td style="border-left:4px solid #164068;background-color:#EEF4FA;padding:12px 16px;' + F + '">'
        + '<div style="font-size:11px;color:#475569;letter-spacing:1px;text-transform:uppercase;">Società sottoposta a revisione legale</div>'
        + '<div style="font-size:17px;font-weight:bold;color:#0A2844;margin-top:3px;">' + esc(d.cliente) + '</div>'
        + (d.committente ? '<div style="font-size:12px;color:#475569;margin-top:6px;">Soggetto incaricato della revisione legale: <strong style="color:#0A2844;">' + esc(firmatario(d)) + '</strong></div>' : '')
        + '<div style="font-size:12px;color:#475569;margin-top:6px;">Bilancio al ' + esc(dataEstesa(d.bilancio)) + ' &nbsp;&middot;&nbsp; Riferimento <strong style="color:#0A2844;">' + esc(d.codice) + '</strong></div>'
        + '</td></tr></table>'
        + '<p style="' + P + '">Spett.le <strong>' + esc(d.destinatario) + '</strong>,</p>'
        + par.map(x => '<p style="' + P + '">' + esc(x) + '</p>').join('')
        + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 18px;"><tr>'
        + '<td style="border:1px solid #F0D27A;border-left:4px solid #C9A227;background-color:#FFFBEB;padding:14px 16px;' + F + 'font-size:15px;line-height:1.6;color:#1E293B;">'
        + '<div style="font-weight:bold;color:#0A2844;margin-bottom:6px;">' + esc(i.entro) + '</div>'
        + '<div style="margin-bottom:4px;">La risposta va inviata:</div>'
        + '<table role="presentation" cellpadding="0" cellspacing="0" border="0">'
        + i.come.map(x => '<tr><td valign="top" style="padding:2px 8px 2px 0;' + F + 'font-size:15px;color:#164068;">&bull;</td><td style="padding:2px 0;' + F + 'font-size:15px;line-height:1.5;color:#1E293B;">' + esc(x) + '</td></tr>').join('')
        + '</table></td></tr></table>'
        + '<p style="' + P + '">' + esc(i.perche) + '</p>'
        + (i.gia ? '<p style="' + P + 'color:#475569;">' + esc(i.gia) + '</p>' : '')
        + '<p style="' + P + '">' + esc(SALUTO) + '</p>'
        + '<p style="margin:18px 0 0;' + F + 'font-size:15px;line-height:1.5;color:#0A2844;"><strong>' + esc(firmatario(d)) + '</strong>' + (d.committente ? '' : '<br><span style="font-size:13px;color:#475569;">Società di revisione legale</span>') + '</p>'
        + '</td></tr>'
        + '<tr><td style="padding:16px 28px 22px;"><div style="border-top:1px solid #E2E8F0;padding-top:12px;' + F + 'font-size:11px;line-height:1.5;color:#64748B;text-align:justify;">'
        + 'L\'invio delle lettere di circolarizzazione è una procedura di revisione volta ad acquisire direttamente dai terzi elementi probativi sui rapporti intrattenuti con la società revisionata. '
        + 'Questo messaggio e il suo allegato sono riservati al destinatario indicato: se lo avete ricevuto per errore, Vi preghiamo di comunicarcelo rispondendo a questa PEC e di cancellarlo. '
        + (d.committente ? esc(firmatario(d)) : 'Revilaw S.p.A. &middot; www.revilaw.it') + '</div></td></tr>'
        + '</table></td></tr></table></body></html>';
}

/* Chi e' in copia di una lettera: fissato sulla lettera quando e' stata
   preparata, vale per il primo invio e per i solleciti. */
function copiaDi(invio) {
    const cc = (invio && invio.copie && Array.isArray(invio.copie.cc)) ? invio.copie.cc.slice() : [];
    // la societa' (la PEC indicata con la sua autorizzazione) e' in copia di ogni PEC che parte per suo conto
    if (invio && invio.autorizzazione && invio.autorizzazione.pec) cc.push(invio.autorizzazione.pec);
    const dest = String((invio && invio.pec) || '').trim().toLowerCase();
    return Array.from(new Set(cc.map(x => String(x || '').trim().toLowerCase()).filter(x => EMAIL_RE.test(x) && x !== dest)));
}
/* I dati del messaggio di un passo, presi dalla scheda dell'invio. */
function datiMessaggio(invio, passo) {
    const p = (invio.passi || {})[passo] || {};
    const primo = (invio.passi || {}).primo || {}, s1 = (invio.passi || {}).sollecito1 || {};
    return {
        cliente: invio.cliente, destinatario: invio.destinatario, categoria: invio.categoria,
        bilancio: invio.bilancio, codice: invio.codice, casella: configurazione(invio.casella).mittente,
        // a nome di chi: quello fissato sulla lettera quando e' stata preparata
        committente: invio.committente && invio.committente.nome ? { tipo: invio.committente.tipo, nome: invio.committente.nome } : null,
        // l'indirizzo in piu' a cui mandare la risposta, fissato sulla lettera quando e' stata preparata
        rispondiAnche: (invio.copie && invio.copie.rispondi) || '',
        // l'autorizzazione della societa' allegata, fissata sulla lettera quando e' stata preparata
        autorizzazione: invio.autorizzazione && invio.autorizzazione.data ? { data: invio.autorizzazione.data, firmatario: invio.autorizzazione.firmatario, ruolo: invio.autorizzazione.ruolo } : null,
        scadenza: passo === 'primo' ? invio.scadenza : (p.scadenza || invio.scadenza),
        scadenzaPrima: invio.scadenza,
        inviatoIl: primo.inviatoIl ? giornoRoma(primo.inviatoIl) : giornoRoma(),
        sollecito1Il: s1.inviatoIl ? giornoRoma(s1.inviatoIl) : ''
    };
}
function messaggio(invio, passo) {
    const d = datiMessaggio(invio, passo);
    return { oggetto: oggetto(passo, d), testo: testoSemplice(passo, d), html: html(passo, d) };
}

module.exports = {
    configurazione, configurato, caselle, casellaBreve, idCasella, STUDIO,
    TIPI_COMMITTENTE, TIPI_ESTERNI, committentePulito, esternoPulito, esternoDetto,
    LIMITI, CATEGORIE, AMBITI, ambitoDi, PASSI, NOME_PASSO, EMAIL_RE,
    giornoValido, orarioValido, giornoRoma, istanteRoma, oraBreve, aggiungiGiorni, dataEstesa, dataBreve,
    codiceNuovo, codiceDa, riferimentoNuovo, unaRiga, nomeFile, megabyte,
    controllaRichiesta, oggetto, testoSemplice, html, datiMessaggio, messaggio, copiaDi
};
