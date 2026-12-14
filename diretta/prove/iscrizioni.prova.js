/* ============================================================
   PROVE - le iscrizioni dal modulo del sito: la password dopo la conferma
   ------------------------------------------------------------
       node iscrizioni.prova.js [--firestore 8330] [--auth 9330]

   Se sulle due porte non risponde gia' un emulatore, la prova ne
   avvia uno suo (con le regole vere) e lo ferma alla fine.

   Chiama DAVVERO la funzione del modulo del sito,
   email-service/api/iscrizione-nuova.js, come la chiama Vercel (req e
   res finti), con DUE progetti Firebase negli emulatori, come in
   produzione: quello dello studio (l'app predefinita di firebase-admin,
   con una chiave di servizio finta del progetto "demo-studio-prova":
   la' finisce la scheda dell'iscrizione) e quello della diretta (l'app
   "diretta", demo-ngb-eventi: la' finiscono account e partecipanti).
   Niente SMTP: la conferma del sito non parte (server di posta
   inesistente, e il modulo risponde lo stesso), le email della diretta
   vanno nella posta finta, risultati/iscrizioni-posta.jsonl.

   COSA DIMOSTRA.
   1. Interruttore spento (il predefinito): il modulo salva la scheda
      come sempre e nella diretta non succede niente.
   2. Interruttore acceso: chi si iscrive "online" (email scritta in
      maiuscolo e con spazi) ha subito l'account, ma le credenziali
      restano «da confermare» e non parte niente; al clic su «Conferma
      il tuo indirizzo email» (l'azione vera "conferma-email", con la
      firma vera) arriva l'email con la password («La tua email: <email>»
      e la password); la password funziona con l'accesso vero
      della diretta (entra), con l'email scritta in qualunque modo; la
      risposta del modulo resta { ok: true } e arriva in pochi secondi.
      Da qui in avanti "si iscrive e conferma" vuol dire: il modulo, poi
      il clic sulla sua scheda.
   3. Iscrizione ripetuta: nessuna seconda password, nessuna seconda
      email; la password di prima vale ancora.
   4. Due iscrizioni della stessa email nello stesso istante: un account,
      una email.
   5. Email che ha gia' un account con la password (import di Milano e
      credenziali inviate): si aggiunge Napoli, arrivano UNA volta le
      credenziali di Napoli (OGNI EVENTO, LE SUE CREDENZIALI), con una
      password nuova, il pulsante per /diretta/?e=napoli-2026 e la nota che
      quella di Milano non vale piu' (e infatti non vale piu').
      Iscritta di nuovo: niente.
   6. Email caricata dal file e mai raggiunta (credenziali "da
      inviare"): con l'iscrizione dal modulo riceve le credenziali (la
      prima password). E dopo, quando il gestore manda le credenziali
      di Milano, riceve quelle di Milano, con una password nuova e il
      collegamento a Milano.
   7. Una pagina che non porta a nessun evento (Roma, etichetta o
      percorso), la modalita' "presenza", gli aderenti, un evento
      terminato: niente. Ma un evento terminato con la differita attiva
      iscrive ancora, e le credenziali sono quelle della differita (7 ter).
   8. L'invio subito che non riesce (Brevo rifiuta il login): la
      persona resta "in coda" e la manda il cron al giro dopo.
   9. Su Vercel il modulo NON aspetta la diretta (waitUntil): con Brevo
      lento risponde prima che l'email parta, e nello stesso tempo per
      un indirizzo nuovo (account, password, email) e per uno gia'
      iscritto: il tempo della risposta non dice chi e' iscritto.
   10. La diretta non configurata: il modulo risponde come sempre e la
      scheda e' salvata; nessun account.
   12. Quale pagina conta: con Napoli e Roma accesi, il percorso di
      Napoli con l'etichetta di Roma porta a Napoli (vince il percorso);
      l'etichetta vale solo senza percorso (o con la home).
   13. «Password dimenticata?» PRIMA di «Invia le credenziali»: il
      collegamento lascia resetInviato sul profilo; il gestore manda le
      credenziali e a lei arrivano lo stesso, dicendo che la password di
      prima (anche quella scelta da lei) non vale piu'; cosi' dal modulo
      di un altro evento (le credenziali di quell'evento) e con il
      "Reinvia" del gestore («sostituisce le precedenti»).
   14. Email corretta dal gestore (credenziali di Milano partite al
      vecchio indirizzo), poi iscrizione dal modulo di Napoli con il
      nuovo (credenziali, prima password per quella casella), poi
      «Invia le credenziali» di Milano: le credenziali di Milano al
      nuovo indirizzo, con la nota sulla password di Napoli (non su
      quella partita al vecchio indirizzo).
   15. Due persone con la stessa email (info@...): la seconda non
      finisce nell'account della prima (niente evento aggiunto, niente
      email, account intatto), e c'e' una riga «da verificare» per il
      gestore (email-condivisa, con il nome sull'account), anche contro
      un account di un altro evento; iscritta di nuovo: la stessa riga
      (volte 2); l'elenco e «Segna come vista» (lib, come le azioni
      'da-verificare' e 'da-verificare-archivia').
   16. Indirizzi che il modulo del sito accetta e la diretta no: la
      scheda del sito c'e', nessun account, una riga «da verificare»
      (email-non-valida) con l'indirizzo come l'ha scritto la persona.
   17. I limiti del modulo pubblico: per rete (IPv6 della stessa /64:
      oltre DIRETTA_MODULO_RETE_ORA l'account si crea ma la password la
      manda il gestore), in tutto (DIRETTA_MODULO_ORA), e la parte del
      tetto giornaliero (60% di DIRETTA_MAX_GIORNO: oltre, restano in
      coda anche per il cron, mentre le credenziali del gestore e
      «Password dimenticata?» partono); i log dicono il limite, senza
      dati personali.
   17 bis. PRIMA LA CONFERMA, i casi: due clic insieme (una email); il
      clic che arriva prima dell'account (lo crea il clic, e l'iscrizione
      che arriva dopo non manda niente); il clic a interruttore spento
      (niente, resta «da confermare»); «Invia le credenziali» non
      raggiunge chi aspetta la conferma, «Invia anche a loro» si'
      (accoda 'da-confermare'), e il clic dopo non manda una seconda
      email; i conteggi della scheda Email; il gestore che corregge
      l'email di chi aspetta la conferma (torna «da inviare»).
   18. La conferma del sito per chi si iscrive online dice che arrivera'
      un'email con la password (niente date promesse) e ricorda lo Spam;
      con il pulsante chiede prima la conferma; quella per la sala non
      cambia.
   19. La riconciliazione (lib/diretta-riconcilia.js, nel giro del cron):
      acceso l'interruttore se ne salva il momento; la scheda di prima
      dell'accensione non parte nemmeno al clic; il servizio della
      diretta che fallisce durante dalModulo E durante il clic (un errore
      simulato nella prenotazione): il modulo e la pagina della conferma
      rispondono { ok: true }, la scheda c'e' nel progetto del sito,
      l'account no; il giro del cron crea l'account e manda la password
      UNA volta (e con quella si entra); chi non ha cliccato ha l'account
      «da confermare» e la password al clic; il clic perso di chi aveva
      gia' l'account lo ritrova la seconda passata (le schede
      confermate); la conferma d'ufficio (pregresso) non manda niente; le
      schede di prima dell'accensione, di un altro evento, in sala o
      annullate restano fuori; il limite orario ferma la riconciliazione (la scheda
      torna al giro dopo), il 60% del tetto del giorno vale anche qui; un
      secondo giro non fa niente di nuovo; il cursore si ricorda (senza
      indirizzi); senza la chiave del sito, o con la lettura che fallisce,
      si salta e il cron va avanti.
   20. Chi annulla dal collegamento della conferma ("completa-salva"):
      esce dall'evento (account senza l'evento, permessi aggiornati,
      annullatoDalSito sul profilo, eventiTolti in sessioni), con il token
      di prima le regole VERE non gli fanno piu' leggere l'evento (403),
      all'accesso «nessun evento», una riga «da verificare»
      annullata-dal-sito; le credenziali non ancora partite si cancellano
      e il cron non le manda; la riconciliazione non lo rimette dentro;
      chi ha un'altra scheda online attiva resta; un altro posto
      dell'ordine con la sua email esce anche lui; togliendo
      l'annullamento, a interruttore acceso si rientra (le credenziali
      con una password nuova, l'evento si legge di nuovo), a interruttore
      spento solo la riga riattivata-dal-sito; chi annulla prima di
      cliccare perde le credenziali «da confermare», e il clic sulla
      scheda annullata non manda niente; togliendo l'annullamento a una
      scheda non confermata si rientra «da confermare» (la password al
      clic); le righe viste restano nel database e la riconciliazione non
      le riapre.
   21. La stampa degli Ascolti (lib/diretta-ascolti.js,
      iscrizioniCollegati, azione 'ascolti-iscrizioni'): per chi si e'
      collegato (minuti in onda, o la pagina aperta da mezz'ora prima
      dell'inizio) i dati della sua scheda del sito, letti al momento
      (lib/sito-iscrizioni.js, schedePerEmail, a lotti di 30): vale la
      scheda della pagina dell'evento non annullata, poi la piu' recente;
      se c'e' solo quella di un altro evento, quella (altraPagina);
      profilo, settore e fatturato con le etichette leggibili; fuori chi
      non si e' collegato, chi era a un altro evento, chi non ha una
      scheda; niente si scrive, nel log solo numeri; senza la chiave
      dello studio { sito: false }; evento che non c'e': 404.
   11. I due progetti restano separati (nessuna scheda nella diretta,
      nessun account nello studio); nessuna password in chiaro nei log
      ne' in Firestore; nessun indirizzo email nei log della diretta;
      in nessuna email compare un "nome utente", in tutte la frase
      dello Spam.
   Esce con 1 se qualcosa e' rosso.
   ============================================================ */
'use strict';
const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

function argomento(nome, predefinito) {
    const i = process.argv.indexOf('--' + nome);
    return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : predefinito;
}
const PORTA_FS = Number(argomento('firestore', 8330));
const PORTA_AUTH = Number(argomento('auth', 9330));
// il server di posta finto del sito (vedi smtpFinto): dice sempre di no
const PORTA_SMTP = PORTA_FS + 9;
const PROGETTO = 'demo-ngb-eventi';
const PROGETTO_STUDIO = 'demo-studio-prova';
const RISULTATI = path.resolve(__dirname, 'risultati');
const POSTA = path.join(RISULTATI, 'iscrizioni-posta.jsonl');
const SERVIZIO = path.resolve(__dirname, '../../email-service');
const ETICHETTA_NAPOLI = 'Napoli 2 Ottobre 2026 - Manifestazione di interesse';
const FRASE_SPAM = 'Non trovi l\'email? Controlla nella cartella Spam o Promozioni e segna il mittente come sicuro.';
const CONTESTO_VERCEL = Symbol.for('@vercel/request-context');

/* ---------- l'ambiente, PRIMA di caricare il servizio ---------- */
const { privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' }
});
Object.assign(process.env, {
    DIRETTA_EMULATORE: '1',
    DIRETTA_PROGETTO: PROGETTO,
    FIRESTORE_EMULATOR_HOST: '127.0.0.1:' + PORTA_FS,
    FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:' + PORTA_AUTH,
    DIRETTA_POSTA_FINTA: POSTA,
    DIRETTA_PAUSA_MS: '0',
    DIRETTA_MAX_GIORNO: '0',
    // il progetto dello studio: una chiave finta (l'emulatore non la chiede, firebase-admin si')
    FIREBASE_SERVICE_ACCOUNT: JSON.stringify({ project_id: PROGETTO_STUDIO, private_key: privateKey, client_email: 'prova@' + PROGETTO_STUDIO + '.iam.gserviceaccount.com' }),
    // la conferma del sito non parte: un server di posta finto che risponde 554 (smtpFinto, qui sotto)
    SMTP_HOST: '127.0.0.1', SMTP_PORT: String(PORTA_SMTP), SMTP_USER: 'nessuno', SMTP_PASS: 'nessuna',
    /* La riconciliazione (lib/diretta-riconcilia.js) gira in ogni giro del
       cron: fino alla prova 19 le schede sono tutte "troppo recenti" (un
       giorno di attesa) e non la tocca nessuno, cosi' le prove di prima
       vedono solo il modulo; la 19 la mette a 0. */
    DIRETTA_RICONCILIA_ATTESA_MS: String(24 * 3600 * 1000)
});
['DIRETTA_POSTA_ERRORE_ACCOUNT', 'DIRETTA_POSTA_RITARDO_MS', 'DIRETTA_POSTA_RIFIUTA', 'DIRETTA_POSTA_INCERTA', 'DIRETTA_POSTA_ERRORE_MESSAGGIO',
    'DIRETTA_FIREBASE_SERVICE_ACCOUNT', 'APP_BASE_URL', 'BREVO_API_KEY',
    'DIRETTA_MODULO_RETE_ORA', 'DIRETTA_MODULO_ORA', 'DIRETTA_MODULO_PERCENTO'].forEach(k => { delete process.env[k]; });

/* ---------- il server di posta finto del sito ----------
   Risponde 554 al saluto e chiude: la mail di conferma del sito non parte
   e lib/conferma-email.js NON fa il secondo tentativo (un 5xx non e'
   «transitorio»). Prima qui c'era una porta chiusa: ECONNREFUSED e'
   transitorio, il servizio aspettava 1,5 s e riprovava, e il modulo
   rispondeva dopo un secondo e mezzo, oltre la soglia della prova 9. */
const smtpFinto = net.createServer(s => { s.on('error', () => {}); s.end('554 5.7.1 Nessun invio dalle prove\r\n'); });
smtpFinto.listen(PORTA_SMTP, '127.0.0.1');

/* ---------- i log: tutto quello che il servizio scrive, per controllarlo alla fine ---------- */
const righeLog = [];
const logVero = console.log, erroreVero = console.error;
function dalServizio(args) { return args.map(a => (a && a.stack) ? a.stack : String(a)).join(' '); }
console.error = (...a) => { righeLog.push(dalServizio(a)); };
console.log = (...a) => {
    const t = dalServizio(a);
    if (/^\[diretta/.test(t)) righeLog.push(t);
    logVero.apply(console, a);
};

const admin = require(path.join(SERVIZIO, 'node_modules/firebase-admin'));
const modulo = require(path.join(SERVIZIO, 'api/iscrizione-nuova.js'));
const { contesto } = require(path.join(SERVIZIO, 'lib/diretta-firebase'));
const D = require(path.join(SERVIZIO, 'lib/diretta-dati'));
const A = require(path.join(SERVIZIO, 'lib/diretta-accesso'));
const invio = require(path.join(SERVIZIO, 'lib/diretta-invio'));
const C = require(path.join(SERVIZIO, 'lib/diretta-comune'));
const I = require(path.join(SERVIZIO, 'lib/diretta-iscrizione'));
const MNGB = require(path.join(SERVIZIO, 'lib/mail-ngb'));
const NL = require(path.join(SERVIZIO, 'lib/newsletter'));
const S = require(path.join(SERVIZIO, 'lib/sito-iscrizioni'));

let rossi = 0, verdi = 0;
function vero(cond, descrizione, dettaglio) {
    if (cond) { verdi++; logVero('  ok  ' + descrizione); }
    else { rossi++; logVero('ROSSO ' + descrizione + (dettaglio ? '\n       ' + dettaglio : '')); }
}
function titolo(t) { logVero('\n' + t); }
const pausa = ms => new Promise(r => setTimeout(r, ms));

/* ---------- gli emulatori (come in doppioni.prova.js) ---------- */
function portaAperta(porta) {
    return new Promise(r => {
        const s = net.connect(porta, '127.0.0.1');
        s.on('connect', () => { s.destroy(); r(true); });
        s.on('error', () => r(false));
    });
}
async function assicuraEmulatori() {
    if (await portaAperta(PORTA_FS) && await portaAperta(PORTA_AUTH)) return null;
    const cartella = fs.mkdtempSync(path.join(os.tmpdir(), 'ngb-iscrizioni-'));
    fs.copyFileSync(path.resolve(__dirname, '../firebase/firestore.rules'), path.join(cartella, 'firestore.rules'));
    fs.writeFileSync(path.join(cartella, 'firebase.json'), JSON.stringify({
        firestore: { rules: 'firestore.rules' },
        emulators: {
            auth: { port: PORTA_AUTH, host: '127.0.0.1' },
            firestore: { port: PORTA_FS, host: '127.0.0.1', websocketPort: PORTA_FS + 5 },
            hub: { port: PORTA_FS + 3, host: '127.0.0.1' },
            logging: { port: PORTA_FS + 4, host: '127.0.0.1' },
            ui: { enabled: false }
        }
    }));
    const locale = path.resolve(__dirname, 'node_modules/.bin/firebase');
    const figlio = spawn(fs.existsSync(locale) ? locale : 'firebase', ['emulators:start', '--only', 'auth,firestore', '--project', PROGETTO], {
        cwd: cartella, stdio: ['ignore', 'pipe', 'pipe'], env: Object.assign({}, process.env, { FORCE_COLOR: '0' })
    });
    await new Promise((ok, ko) => {
        const limite = setTimeout(() => ko(new Error('emulatori non pronti in 120 s')), 120000);
        const leggi = d => { if (/All emulators ready/.test(String(d))) { clearTimeout(limite); ok(); } };
        figlio.stdout.on('data', leggi);
        figlio.stderr.on('data', d => { if (/Error:/.test(String(d))) process.stderr.write(d); });
        figlio.on('exit', c => { clearTimeout(limite); ko(new Error('emulatori usciti (' + c + ')')); });
    });
    logVero('(emulatori avviati dalla prova: firestore ' + PORTA_FS + ', auth ' + PORTA_AUTH + ')');
    return figlio;
}
function fermaEmulatori(figlio) {
    if (!figlio) return Promise.resolve();
    return new Promise(r => {
        const forza = setTimeout(() => { try { figlio.kill('SIGKILL'); } catch (_) { /* gia' fermo */ } r(); }, 20000);
        figlio.on('exit', () => { clearTimeout(forza); r(); });
        figlio.kill('SIGINT');
    });
}
async function svuota() {
    const richieste = [PROGETTO, PROGETTO_STUDIO].map(p => fetch('http://127.0.0.1:' + PORTA_FS + '/emulator/v1/projects/' + p + '/databases/(default)/documents', { method: 'DELETE' }))
        .concat([PROGETTO, PROGETTO_STUDIO].map(p => fetch('http://127.0.0.1:' + PORTA_AUTH + '/emulator/v1/projects/' + p + '/accounts', { method: 'DELETE' })));
    const r = await Promise.all(richieste);
    if (r.some(x => !x.ok)) throw new Error('svuotamento degli emulatori non riuscito');
}

/* ---------- il modulo del sito, come lo chiama Vercel ---------- */
let ipProgressivo = 0;
async function chiamaModulo(corpo, ip) {
    const req = { method: 'POST', headers: { 'x-forwarded-for': ip }, body: JSON.stringify(corpo) };
    const res = { stato: 0, corpo: null, intestazioni: {} };
    res.setHeader = (k, v) => { res.intestazioni[k.toLowerCase()] = v; };
    res.status = c => { res.stato = c; return res; };
    res.json = d => { res.corpo = d; return res; };
    res.end = () => res;
    const t0 = Date.now();
    await modulo(req, res);
    res.ms = Date.now() - t0;
    return res;
}
async function iscrivi(dati, opz) {
    const o = opz || {};
    const corpo = Object.assign({
        data: '26/09/2026 10:' + String(10 + (ipProgressivo % 50)).padStart(2, '0') + ':00', pagina: ETICHETTA_NAPOLI,
        azienda: 'Prova srl', ruolo: '', telefono: '', messaggio: '', modalita: 'online', privacy: true, marketing: false
    }, dati);
    ipProgressivo++;
    return chiamaModulo(corpo, o.ip || ('10.50.' + Math.floor(ipProgressivo / 200) + '.' + (ipProgressivo % 200 + 1)));
}
/* Il collegamento della conferma ("completa-salva"), come lo usa la
   pagina /completa_iscrizione/: un elemento per posto, { annulla: true }
   per annullarlo. La firma e' quella vera (lib/newsletter.js). */
async function completa(idDoc, partecipanti) {
    return chiamaModulo({ azione: 'completa-salva', d: idDoc, t: NL.firmaCompleta(idDoc), partecipanti: partecipanti }, '10.90.0.' + (1 + (ipProgressivo++ % 200)));
}

/* Il clic su «Conferma il tuo indirizzo email» nella mail del sito, come
   lo fa la pagina /conferma_email/: l'azione "conferma-email" con la firma
   vera (lib/newsletter.js). */
async function confermaScheda(idDoc, ip) {
    return chiamaModulo({ azione: 'conferma-email', d: idDoc, t: NL.firmaConfermaEmail(idDoc) }, ip || ('10.95.0.' + (1 + (ipProgressivo++ % 200))));
}

/* ---------- la posta finta ---------- */
function leggiPosta() {
    if (!fs.existsSync(POSTA)) return [];
    return fs.readFileSync(POSTA, 'utf8').split('\n').filter(Boolean).map(r => JSON.parse(r));
}
const postaA = (email, tipo) => leggiPosta().filter(m => m.a === email && (!tipo || m.tipo === tipo));
const passwordDi = m => ((/\nPassword: (\S+)\n/.exec(m.testo || '')) || [])[1] || '';

(async () => {
    const emulatori = await assicuraEmulatori();
    let ctx = null;
    const passwordViste = [];
    try {
        await svuota();
        fs.mkdirSync(RISULTATI, { recursive: true });
        try { fs.unlinkSync(POSTA); } catch (_) { /* non c'era */ }
        ctx = contesto();
        const studio = () => admin.app().firestore();
        /* Il profilo di un'email. Ogni evento ha i suoi account (la stessa
           email in due eventi = due account): con `idEvento` quello di
           quell'evento; senza, il primo (per le email con un account solo). */
        const profiloDi = async (email, idEvento) => {
            const i = await ctx.db.collection('indirizzi').doc(email).get();
            if (!i.exists) return null;
            const d = i.data();
            const uid = idEvento ? ((d.perEvento || {})[idEvento] || '') : (D.uidDellEmail(d)[0] || '');
            if (!uid) return null;
            const p = await ctx.db.collection('partecipanti').doc(uid).get();
            return p.exists ? Object.assign({ uid: p.id }, p.data()) : null;
        };
        /* Le schede del sito di un indirizzo (come l'ha scritto la persona: si
           confronta senza spazi e senza maiuscole), dalla piu' recente. */
        const schedeConEmail = async email => {
            const e = String(email).trim().toLowerCase();
            const s = await studio().collection('iscrizioni').get();
            return s.docs.filter(d => String(d.data().email || '').trim().toLowerCase() === e)
                .map(d => Object.assign({ id: d.id }, d.data()))
                .sort((a, b) => (b.ricevuto ? b.ricevuto.toMillis() : 0) - (a.ricevuto ? a.ricevuto.toMillis() : 0));
        };
        // il clic sulla scheda piu' recente di quell'indirizzo
        const conferma = async (email, opz) => {
            const sc = (await schedeConEmail(email))[0];
            if (!sc) throw new Error('nessuna scheda da confermare');
            return confermaScheda(sc.id, opz && opz.ip);
        };
        // si iscrive e conferma: il modulo, poi il clic (dalla stessa rete)
        const iscriviEConferma = async (dati, opz) => {
            const r = await iscrivi(dati, opz);
            r.conferma = await conferma(dati.email, opz);
            return r;
        };
        const CONFERMA_EMAIL = require(path.join(SERVIZIO, 'lib/conferma-email'));
        // l'accesso vero della diretta, con l'email scritta come la scrive la persona
        const entra = async (email, password, ip) => {
            try { return Object.assign({ stato: 200 }, await A.entra(ctx, { email: email, password: password, ip: ip || '10.60.0.1', userAgent: 'prova' })); } catch (e) { return { stato: e.stato || 500, codice: e.codice }; }
        };

        titolo('Preparazione: gli eventi della diretta');
        /* Le date degli eventi sono relative a oggi: un evento gia' finito
           non riceve iscrizioni dal modulo (eventoDelModulo lo scarta), e
           con le date fisse di Napoli la prova smetteva di passare dopo il 2
           ottobre 2026. */
        const giornoFra = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
        const EV = {
            titolo: 'Next Generation Business 2026 · Napoli', luogo: 'Napoli', data: giornoFra(30), oraInizio: '09:00', oraFine: '17:30',
            paginaEvento: '/napoli_ottobre_2026/', unSoloDispositivo: false, promemoria: { giornoPrima: false, oraPrima: false }
        };
        const napoli = await D.salvaEvento(ctx, Object.assign({ nuovo: true, id: 'napoli-2026' }, EV));
        await D.salvaEvento(ctx, Object.assign({ nuovo: true, id: 'milano-2026' }, EV, { titolo: 'Evento di Milano', data: giornoFra(48), paginaEvento: '/milano_2026/' }));
        vero(napoli.iscrizioniAutomatiche === false, 'Napoli e Milano create; a Napoli l\'invio automatico e\' spento di base');

        /* ---------- 1 ---------- */
        titolo('1. Interruttore spento: il modulo come sempre, nella diretta niente');
        const spento = await iscrivi({ nome: 'Sara', cognome: 'Spenta', email: 'sara.spenta@esempio.it' });
        vero(spento.stato === 200 && spento.corpo && spento.corpo.ok === true, 'il modulo risponde { ok: true }');
        const schede = await studio().collection('iscrizioni').where('email', '==', 'sara.spenta@esempio.it').get();
        vero(schede.size === 1 && schede.docs[0].data().modalita === 'online', 'la scheda e\' salvata nel progetto dello studio (modalita\' online)');
        vero(!(await profiloDi('sara.spenta@esempio.it')) && leggiPosta().length === 0, 'nessun account della diretta e nessuna email');

        /* ---------- 2 ---------- */
        titolo('2. Interruttore acceso: l\'account subito, la password dopo la conferma dell\'indirizzo');
        const acceso = await D.cambiaIscrizioni(ctx, { idEvento: 'napoli-2026', iscrizioniAutomatiche: true });
        vero(acceso.iscrizioniAutomatiche === true, 'il gestore accende «Invia subito la password a chi si iscrive dal modulo del sito»');
        const luca = await iscrivi({ nome: 'Luca', cognome: 'Nuovo', email: ' Luca.Nuovo@ESEMPIO.it ' });
        vero(luca.stato === 200 && luca.corpo.ok === true && luca.ms < 4000, 'il modulo risponde { ok: true } in ' + luca.ms + ' ms');
        const pLuca = await profiloDi('luca.nuovo@esempio.it');
        vero(!!pLuca && pLuca.email === 'luca.nuovo@esempio.it' && pLuca.origine === 'modulo' && pLuca.nome === 'Luca' && pLuca.eventi.join() === 'napoli-2026' && pLuca.authCreato === true,
            'account creato con l\'email normalizzata, origine "modulo", evento Napoli');
        vero(pLuca && pLuca.invii['napoli-2026'].stato === 'da confermare' && postaA('luca.nuovo@esempio.it').length === 0,
            'ma le credenziali restano «da confermare»: nessuna email finché Luca non conferma il suo indirizzo');
        vero(righeLog.some(r => /\[diretta\] iscrizione dal modulo: \{"idEvento":"napoli-2026","esito":"creato","invio":"da confermare"/.test(r)), 'il log dice «da confermare» (senza dati personali)');
        const clicLuca = await conferma(' Luca.Nuovo@ESEMPIO.it ');
        vero(clicLuca.stato === 200 && clicLuca.corpo.ok === true && clicLuca.corpo.gia === false && clicLuca.corpo.online === true,
            'Luca clicca «Conferma il tuo indirizzo email» (la pagina /conferma_email/, firma vera): { ok: true }');
        const pLuca2 = await profiloDi('luca.nuovo@esempio.it');
        vero(pLuca2 && pLuca2.invii['napoli-2026'].stato === 'inviata' && pLuca2.invii['napoli-2026'].tipo === 'credenziali', 'subito dopo il clic: credenziali "inviata" (tipo credenziali)');
        const credLuca = postaA('luca.nuovo@esempio.it', 'credenziali');
        const pwLuca = credLuca.length ? passwordDi(credLuca[0]) : '';
        passwordViste.push(pwLuca);
        vero(credLuca.length === 1 && /^[A-HJ-NP-Za-km-np-z2-9]{10}$/.test(pwLuca), 'UNA email con la password (10 caratteri, niente caratteri che si confondono)');
        vero(credLuca.length === 1 && credLuca[0].testo.indexOf('La tua email: luca.nuovo@esempio.it\nPassword: ' + pwLuca) >= 0,
            'l\'email dice «La tua email: luca.nuovo@esempio.it» e la password');
        const entraLuca = await entra('  LUCA.NUOVO@esempio.IT ', pwLuca);
        vero(entraLuca.stato === 200 && entraLuca.idEvento === 'napoli-2026' && entraLuca.email === 'luca.nuovo@esempio.it', 'con quella password si entra nella diretta, con l\'email scritta in maiuscolo e con spazi');

        /* ---------- 3 ---------- */
        titolo('3. Iscrizione ripetuta');
        const ancora = await iscriviEConferma({ nome: 'Luca', cognome: 'Nuovo', email: 'luca.nuovo@esempio.it' });
        vero(ancora.stato === 200 && ancora.corpo.ok === true && ancora.conferma.corpo.ok === true, 'il modulo risponde { ok: true }, e anche la conferma della scheda nuova');
        const ancoraDue = await conferma('luca.nuovo@esempio.it');
        vero(postaA('luca.nuovo@esempio.it').length === 1 && ancoraDue.corpo.gia === true, 'nessuna seconda email (e nessuna seconda password), nemmeno cliccando di nuovo');
        vero((await entra('luca.nuovo@esempio.it', pwLuca)).stato === 200, 'la password di prima vale ancora');

        /* ---------- 4 ---------- */
        titolo('4. La stessa email due volte nello stesso istante');
        const [g1, g2] = await Promise.all([
            iscrivi({ nome: 'Gemma', cognome: 'Doppia', email: 'gemma.doppia@esempio.it' }),
            iscrivi({ nome: 'Gemma', cognome: 'Doppia', email: 'GEMMA.DOPPIA@esempio.it' })
        ]);
        const utentiGemma = (await ctx.db.collection('partecipanti').where('emailNorm', '==', 'gemma.doppia@esempio.it').get()).size;
        vero(g1.corpo.ok && g2.corpo.ok && utentiGemma === 1 && postaA('gemma.doppia@esempio.it').length === 0, 'un account, nessuna email (non ha ancora confermato)');
        // e poi le due conferme, una per scheda, nello stesso istante
        const schedeGemma = await schedeConEmail('gemma.doppia@esempio.it');
        await Promise.all(schedeGemma.map(s => confermaScheda(s.id)));
        vero(schedeGemma.length === 2 && postaA('gemma.doppia@esempio.it', 'credenziali').length === 1, 'confermate le due schede insieme: una email di credenziali');
        passwordViste.push(passwordDi(postaA('gemma.doppia@esempio.it', 'credenziali')[0] || {}));

        /* ---------- 5 ---------- */
        titolo('5. Un\'email che ha gia\' un account e una password per un altro evento (Milano): per Napoli un account suo');
        await D.crea(ctx, { idEvento: 'milano-2026', righe: [{ riga: 2, nome: 'Anna', cognome: 'Bianchi', email: 'anna.bianchi@esempio.it', azienda: 'X' }] });
        vero(postaA('anna.bianchi@esempio.it').length === 0, 'l\'import di Milano non manda email');
        await invio.accoda(ctx, { idEvento: 'milano-2026', chi: 'da-inviare' });
        await invio.avanzaCoda(ctx, { idEvento: 'milano-2026', budgetMs: 20000 });
        const credAnna = postaA('anna.bianchi@esempio.it', 'credenziali');
        const pwAnna = credAnna.length ? passwordDi(credAnna[0]) : '';
        passwordViste.push(pwAnna);
        vero(credAnna.length === 1 && !!pwAnna, 'con «Invia le credenziali» Anna riceve la password di Milano');
        const anna = await iscriviEConferma({ nome: 'Anna', cognome: 'Bianchi', email: 'Anna.Bianchi@esempio.it' });
        const pAnna = await profiloDi('anna.bianchi@esempio.it', 'napoli-2026');
        const pAnnaMilano = await profiloDi('anna.bianchi@esempio.it', 'milano-2026');
        vero(anna.corpo.ok && pAnna && pAnnaMilano && pAnna.uid !== pAnnaMilano.uid && pAnna.eventi.join() === 'napoli-2026' && pAnnaMilano.eventi.join() === 'milano-2026',
            'dal modulo di Napoli: per Napoli un account suo (ogni evento i suoi partecipanti); quello di Milano resta solo di Milano');
        const credAnnaNapoli = postaA('anna.bianchi@esempio.it', 'credenziali').slice(1);
        const pwAnnaNapoli = credAnnaNapoli.length ? passwordDi(credAnnaNapoli[0]) : '';
        passwordViste.push(pwAnnaNapoli);
        vero(credAnnaNapoli.length === 1 && postaA('anna.bianchi@esempio.it', 'iscritto-anche').length === 0, 'arrivano le credenziali di Napoli (UNA email), nessun avviso «Sei iscritto anche a...»');
        vero(credAnnaNapoli.length === 1 && /^Le tue credenziali per la diretta - Next Generation Business 2026 · Napoli$/.test(credAnnaNapoli[0].oggetto)
            && !!pwAnnaNapoli && pwAnnaNapoli !== pwAnna && credAnnaNapoli[0].testo.indexOf('Avevi già ricevuto') < 0 && credAnnaNapoli[0].testo.indexOf('sostituisce') < 0
            && credAnnaNapoli[0].testo.indexOf('Accedi alla diretta: ' + C.linkDiretta() + '?e=napoli-2026') >= 0
            && credAnnaNapoli[0].testo.indexOf('La tua email: anna.bianchi@esempio.it\nPassword: ') >= 0,
        '«Le tue credenziali per la diretta - <Napoli>»: la password del suo account di Napoli, il pulsante per /diretta/?e=napoli-2026, nessuna nota su altre password');
        vero(pAnna.invii['napoli-2026'].stato === 'inviata' && pAnna.invii['napoli-2026'].tipo === 'credenziali', 'sulla voce di Napoli: inviata, tipo "credenziali"');
        const entraMilanoAnna = await entra('anna.bianchi@esempio.it', pwAnna);
        const entraNapoliAnna = await entra('anna.bianchi@esempio.it', pwAnnaNapoli);
        vero(entraMilanoAnna.stato === 200 && entraMilanoAnna.idEvento === 'milano-2026' && entraNapoliAnna.stato === 200 && entraNapoliAnna.idEvento === 'napoli-2026',
            'con la password di Milano entra a Milano, con quella di Napoli a Napoli: due account distinti, nessuna password cambiata');
        const claimsAnna = ((await ctx.auth.getUser(pAnna.uid)).customClaims || {}).eventi || [];
        const claimsAnnaMilano = ((await ctx.auth.getUser(pAnnaMilano.uid)).customClaims || {}).eventi || [];
        vero(claimsAnna.join() === 'napoli-2026' && claimsAnnaMilano.join() === 'milano-2026', 'i permessi: l\'account di Napoli solo Napoli, quello di Milano solo Milano');
        await iscriviEConferma({ nome: 'Anna', cognome: 'Bianchi', email: 'anna.bianchi@esempio.it' });
        vero(postaA('anna.bianchi@esempio.it').length === 2, 'iscritta e confermata di nuovo: niente (le credenziali di Napoli partono una volta sola)');

        /* ---------- 6 ---------- */
        titolo('6. Un\'email caricata dal file e mai raggiunta');
        await D.crea(ctx, { idEvento: 'napoli-2026', righe: [{ riga: 2, nome: 'Bruno', cognome: 'Verdi', email: 'bruno.verdi@esempio.it' }] });
        await D.crea(ctx, { idEvento: 'milano-2026', righe: [{ riga: 2, nome: 'Bruno', cognome: 'Verdi', email: 'bruno.verdi@esempio.it' }] });
        const pBrunoN = await profiloDi('bruno.verdi@esempio.it', 'napoli-2026');
        const pBrunoM = await profiloDi('bruno.verdi@esempio.it', 'milano-2026');
        vero(pBrunoN.invii['napoli-2026'].stato === 'da inviare' && pBrunoM.invii['milano-2026'].stato === 'da inviare' && pBrunoN.uid !== pBrunoM.uid && postaA('bruno.verdi@esempio.it').length === 0,
            'caricato dal file (Napoli e Milano): due account, uno per evento, «da inviare», nessuna email');
        await iscrivi({ nome: 'Bruno', cognome: 'Verdi', email: 'bruno.verdi@esempio.it' });
        vero(postaA('bruno.verdi@esempio.it').length === 0 && (await profiloDi('bruno.verdi@esempio.it', 'napoli-2026')).invii['napoli-2026'].stato === 'da inviare',
            'si iscrive anche dal modulo: ancora niente (aspetta il clic), e per il gestore resta «da inviare»');
        await conferma('bruno.verdi@esempio.it');
        const credBruno = postaA('bruno.verdi@esempio.it', 'credenziali');
        passwordViste.push(passwordDi(credBruno[0] || {}));
        vero(credBruno.length === 1 && (await profiloDi('bruno.verdi@esempio.it', 'napoli-2026')).invii['napoli-2026'].stato === 'inviata', 'conferma il suo indirizzo: riceve le credenziali di Napoli (la sua prima password)');
        await invio.accoda(ctx, { idEvento: 'milano-2026', chi: 'da-inviare' });
        await invio.avanzaCoda(ctx, { idEvento: 'milano-2026', budgetMs: 20000 });
        const credBrunoMilano = postaA('bruno.verdi@esempio.it', 'credenziali').slice(1);
        const pwBrunoMilano = passwordDi(credBrunoMilano[0] || {});
        passwordViste.push(pwBrunoMilano);
        vero(credBrunoMilano.length === 1 && postaA('bruno.verdi@esempio.it', 'iscritto-anche').length === 0
            && credBrunoMilano[0].testo.indexOf('Avevi già ricevuto') < 0 && credBrunoMilano[0].html.indexOf('/diretta/?e=milano-2026"') >= 0,
            'poi il gestore manda le credenziali di Milano: a lui quelle del suo account di Milano, con il collegamento a Milano (nessuna nota: quella di Napoli resta valida)');
        const brunoN = await entra('bruno.verdi@esempio.it', passwordDi(credBruno[0] || {}));
        const brunoM = await entra('bruno.verdi@esempio.it', pwBrunoMilano);
        vero(brunoN.stato === 200 && brunoN.idEvento === 'napoli-2026' && brunoM.stato === 200 && brunoM.idEvento === 'milano-2026',
            'la password di Napoli porta a Napoli, quella di Milano a Milano: account distinti, nessuna password cambiata');

        /* ---------- 7 ---------- */
        titolo('7. Quando non si fa niente');
        const primaNiente = leggiPosta().length;
        await iscrivi({ nome: 'Rita', cognome: 'Roma', email: 'rita.roma@esempio.it', pagina: 'Roma 16 Aprile 2026 - Iscrizione' });
        await iscrivi({ nome: 'Rita', cognome: 'Roma', email: 'rita.roma2@esempio.it', pagina: '/roma_aprile_2026/' });
        vero(!(await profiloDi('rita.roma@esempio.it')) && !(await profiloDi('rita.roma2@esempio.it')), 'una pagina che non porta a nessun evento (etichetta o percorso): nessun account');
        await iscrivi({ nome: 'Paolo', cognome: 'Presente', email: 'paolo.presente@esempio.it', modalita: 'presenza' });
        await iscrivi({ nome: 'Ada', cognome: 'Aderente', email: 'ada.aderente@esempio.it', aderente: true });
        vero(!(await profiloDi('paolo.presente@esempio.it')) && !(await profiloDi('ada.aderente@esempio.it')), 'in presenza o da aderente: nessun account della diretta');
        await iscrivi({ nome: 'Milo', cognome: 'Milano', email: 'milo@esempio.it', pagina: '/milano_2026/' });
        vero(!(await profiloDi('milo@esempio.it')), 'la pagina di Milano, dove l\'interruttore e\' spento: nessun account');
        vero(leggiPosta().length === primaNiente, 'e nessuna email');

        /* ---------- 8 ---------- */
        titolo('8. L\'invio subito non riesce: ci pensa il cron');
        process.env.DIRETTA_POSTA_ERRORE_ACCOUNT = '1';
        const rosa = await iscriviEConferma({ nome: 'Rosa', cognome: 'Rimandata', email: 'rosa.rimandata@esempio.it' });
        delete process.env.DIRETTA_POSTA_ERRORE_ACCOUNT;
        const pRosa = await profiloDi('rosa.rimandata@esempio.it');
        vero(rosa.corpo.ok === true && pRosa && pRosa.invii['napoli-2026'].stato === 'in coda' && postaA('rosa.rimandata@esempio.it').length === 0,
            'Brevo rifiuta il login al clic: il modulo e la conferma rispondono { ok: true }, l\'account c\'e\', le credenziali restano "in coda"');
        vero((await ctx.db.collection('code').doc('napoli-2026').get()).data().attiva === true, 'la coda di Napoli e\' accesa per il cron');
        const cron = await invio.giroCron(ctx, { budgetMs: 60000 });
        const credRosa = postaA('rosa.rimandata@esempio.it', 'credenziali');
        passwordViste.push(passwordDi(credRosa[0] || {}));
        vero(credRosa.length === 1 && cron.code.some(c => c.idEvento === 'napoli-2026' && c.inviate === 1), 'il cron la manda al giro dopo (una email)');
        await invio.giroCron(ctx, { budgetMs: 60000 });
        vero(postaA('rosa.rimandata@esempio.it').length === 1, 'e un altro giro non la rimanda');

        /* ---------- 9 ---------- */
        titolo('9. Su Vercel il modulo e la conferma non aspettano la diretta: lo stesso tempo per un indirizzo nuovo e per uno gia\' iscritto');
        /* Brevo lento (1,5 s per email): se il modulo aspettasse il lavoro
           della diretta, un indirizzo nuovo (account) risponderebbe dopo uno
           gia' iscritto (qualche lettura), e il tempo direbbe chi e'
           iscritto; se la pagina della conferma aspettasse l'invio, ci
           metterebbe un secondo e mezzo in piu'. Ogni lavoro affidato a
           waitUntil si aspetta prima della misura seguente, cosi' non si
           misurano due cose insieme. */
        const affidati = [];
        globalThis[CONTESTO_VERCEL] = { get: () => ({ waitUntil: p => affidati.push(p) }) };
        process.env.DIRETTA_POSTA_RITARDO_MS = '1500';
        const tempiNuovo = [], tempiGia = [], tempiClic = [];
        for (let i = 0; i < 3; i++) {
            const email = 'lia.lenta' + i + '@esempio.it';
            const prima = affidati.length;
            const nuova = await iscrivi({ nome: 'Lia', cognome: 'Lenta' + i, email: email });
            tempiNuovo.push(nuova.ms);
            vero(nuova.corpo.ok === true && affidati.length === prima + 1 && postaA(email).length === 0,
                'indirizzo nuovo: il modulo risponde { ok: true } in ' + nuova.ms + ' ms, il lavoro della diretta passa a waitUntil');
            await affidati[affidati.length - 1];
            const ancora = await iscrivi({ nome: 'Lia', cognome: 'Lenta' + i, email: email });
            tempiGia.push(ancora.ms);
            await affidati[affidati.length - 1];
            const primaClic = affidati.length;
            const clic = await conferma(email);
            tempiClic.push(clic.ms);
            vero(clic.corpo.ok === true && affidati.length === primaClic + 1 && postaA(email).length === 0,
                'il clic sulla conferma: la pagina ha la risposta in ' + clic.ms + ' ms, l\'invio della password passa a waitUntil e non e\' ancora partito');
            await affidati[affidati.length - 1];
        }
        delete process.env.DIRETTA_POSTA_RITARDO_MS;
        delete globalThis[CONTESTO_VERCEL];
        const med = v => v.slice().sort((a, b) => a - b)[Math.floor(v.length / 2)];
        vero(Math.max.apply(null, tempiNuovo.concat(tempiGia, tempiClic)) < 1200 && affidati.length === 9,
            'su Vercel nessuna risposta aspetta Brevo (1,5 s): indirizzo nuovo ' + tempiNuovo.join(', ') + ' ms, gia\' iscritto ' + tempiGia.join(', ') + ' ms, conferma ' + tempiClic.join(', ') + ' ms');
        vero(Math.abs(med(tempiNuovo) - med(tempiGia)) < 250, 'lo stesso tempo: mediana ' + med(tempiNuovo) + ' ms (nuovo) e ' + med(tempiGia) + ' ms (gia\' iscritto)');
        const credLia = [0, 1, 2].map(i => postaA('lia.lenta' + i + '@esempio.it', 'credenziali'));
        credLia.forEach(c => passwordViste.push(passwordDi(c[0] || {})));
        vero(credLia.every(c => c.length === 1) && (await profiloDi('lia.lenta0@esempio.it')).invii['napoli-2026'].stato === 'inviata',
            'finito il lavoro affidato a waitUntil, le email sono partite (una per indirizzo, dopo il clic; la seconda iscrizione non manda niente)');

        /* ---------- 10 ---------- */
        titolo('10. La diretta non configurata');
        delete process.env.DIRETTA_EMULATORE;
        const nc = await iscrivi({ nome: 'Nora', cognome: 'Nonconfigurata', email: 'nora@esempio.it' });
        process.env.DIRETTA_EMULATORE = '1';
        const schedaNora = await studio().collection('iscrizioni').where('email', '==', 'nora@esempio.it').get();
        vero(nc.stato === 200 && nc.corpo.ok === true && schedaNora.size === 1, 'il modulo risponde come sempre e la scheda e\' salvata');
        vero(!(await profiloDi('nora@esempio.it')) && postaA('nora@esempio.it').length === 0, 'nessun account e nessuna email');

        /* ---------- 12 ---------- */
        titolo('12. Quale pagina conta: vince il percorso, l\'etichetta solo senza');
        await D.salvaEvento(ctx, Object.assign({ nuovo: true, id: 'roma-2026' }, EV, { titolo: 'Evento di Roma', data: giornoFra(60), paginaEvento: '/roma_aprile_2026/' }));
        await D.cambiaIscrizioni(ctx, { idEvento: 'roma-2026', iscrizioniAutomatiche: true });
        await iscrivi({ nome: 'Pia', cognome: 'Percorso', email: 'pia.percorso@esempio.it', pagina: 'Roma 16 Aprile 2026 - Iscrizione', percorso: '/napoli_ottobre_2026/' });
        const pPia = await profiloDi('pia.percorso@esempio.it');
        vero(pPia && pPia.eventi.join() === 'napoli-2026', 'Napoli e Roma accesi, percorso di Napoli con l\'etichetta di Roma: iscritta a Napoli (vince il percorso)', pPia ? pPia.eventi.join() : 'nessun account');
        await iscrivi({ nome: 'Rino', cognome: 'Percorso', email: 'rino.percorso@esempio.it', pagina: ETICHETTA_NAPOLI, percorso: '/roma_aprile_2026/index.html' });
        const pRino = await profiloDi('rino.percorso@esempio.it');
        vero(pRino && pRino.eventi.join() === 'roma-2026', 'percorso di Roma con l\'etichetta di Napoli: iscritto a Roma', pRino ? pRino.eventi.join() : 'nessun account');
        await iscrivi({ nome: 'Ugo', cognome: 'Home', email: 'ugo.home@esempio.it', pagina: ETICHETTA_NAPOLI, percorso: '/' });
        const pUgoHome = await profiloDi('ugo.home@esempio.it');
        vero(pUgoHome && pUgoHome.eventi.join() === 'napoli-2026', 'percorso della home (non e\' la pagina di un evento): conta l\'etichetta, Napoli');
        await D.cambiaIscrizioni(ctx, { idEvento: 'roma-2026', iscrizioniAutomatiche: false });

        /* ---------- 13 ---------- */
        titolo('13. «Password dimenticata?» prima di «Invia le credenziali»: le credenziali arrivano lo stesso, e lo dicono');
        const PW_SCELTA = 'MiaScelta2026';
        passwordViste.push(PW_SCELTA);
        await D.crea(ctx, { idEvento: 'milano-2026', righe: [{ riga: 2, nome: 'Rita', cognome: 'Reset', email: 'rita.reset@esempio.it' }] });
        await A.passwordDimenticata(ctx, { email: ' Rita.Reset@esempio.it', ip: '10.62.0.1' });
        const resetRita = postaA('rita.reset@esempio.it', 'reimpostazione');
        let pRita = await profiloDi('rita.reset@esempio.it', 'milano-2026');
        vero(resetRita.length === 1 && postaA('rita.reset@esempio.it', 'credenziali').length === 0 && pRita.invii['milano-2026'].stato === 'da inviare'
            && pRita.resetInviato && Date.now() - pRita.resetInviato.toMillis() < 60000,
        'caricata a Milano (credenziali non ancora inviate), chiede «Password dimenticata?»: il collegamento parte e sul profilo resta resetInviato');
        const oobRita = ((/oobCode=([A-Za-z0-9_-]+)/.exec(resetRita[0] ? resetRita[0].testo : '')) || [])[1] || '';
        const sceglie = await fetch('http://127.0.0.1:' + PORTA_AUTH + '/identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=finta', {
            method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ oobCode: oobRita, newPassword: PW_SCELTA })
        });
        vero(sceglie.status === 200 && (await entra('rita.reset@esempio.it', PW_SCELTA, '10.62.0.2')).stato === 200, 'sceglie la sua password (reimposta.html) ed entra');
        await invio.accoda(ctx, { idEvento: 'milano-2026', chi: 'da-inviare' });
        await invio.avanzaCoda(ctx, { idEvento: 'milano-2026', budgetMs: 20000 });
        pRita = await profiloDi('rita.reset@esempio.it', 'milano-2026');
        const credRitaMilano = postaA('rita.reset@esempio.it', 'credenziali');
        const pwRitaMilano = passwordDi(credRitaMilano[0] || {});
        passwordViste.push(pwRitaMilano);
        vero(credRitaMilano.length === 1 && postaA('rita.reset@esempio.it', 'iscritto-anche').length === 0
            && pRita.invii['milano-2026'].stato === 'inviata' && pRita.invii['milano-2026'].tipo === 'credenziali'
            && credRitaMilano[0].testo.indexOf('Questa password sostituisce quella che usavi finora (anche se l\'avevi scelta tu con «Password dimenticata?»): quella di prima non è più valida.') >= 0,
        'poi il gestore preme «Invia le credenziali» di Milano: a Rita arrivano le credenziali, con la frase che la password di prima (anche quella scelta da lei) non vale più');
        vero((await entra('rita.reset@esempio.it', PW_SCELTA, '10.62.0.3')).stato === 401 && (await entra('rita.reset@esempio.it', pwRitaMilano, '10.62.0.4')).stato === 200,
            '...e infatti la password che aveva scelto non vale più, quella nuova sì');
        await iscriviEConferma({ nome: 'Rita', cognome: 'Reset', email: 'rita.reset@esempio.it' });
        const credRitaNapoli = postaA('rita.reset@esempio.it', 'credenziali').slice(1);
        const pwRitaNapoli = passwordDi(credRitaNapoli[0] || {});
        passwordViste.push(pwRitaNapoli);
        const ritaNapoli = await entra('rita.reset@esempio.it', pwRitaNapoli, '10.62.0.5');
        const ritaMilano = await entra('rita.reset@esempio.it', pwRitaMilano, '10.62.0.8');
        vero(credRitaNapoli.length === 1 && postaA('rita.reset@esempio.it', 'iscritto-anche').length === 0
            && credRitaNapoli[0].testo.indexOf('Avevi già ricevuto') < 0 && credRitaNapoli[0].testo.indexOf('sostituisce') < 0 && credRitaNapoli[0].html.indexOf('/diretta/?e=napoli-2026"') >= 0
            && ritaNapoli.stato === 200 && ritaNapoli.idEvento === 'napoli-2026' && ritaMilano.stato === 200 && ritaMilano.idEvento === 'milano-2026',
        'e dal modulo di Napoli (iscritta e confermata): le credenziali del suo account di Napoli, con il loro collegamento; quella di Milano resta valida per Milano');
        // il "Reinvia" esplicito del gestore (fra due minuti: non e' un doppio clic): di nuovo le credenziali di Milano
        const ctxDopo = Object.assign({}, ctx, { adesso: () => Date.now() + 2 * 60 * 1000 });
        const reRita = await invio.inviaCredenziali(ctxDopo, { uid: pRita.uid, idEvento: 'milano-2026' });
        const credRita = postaA('rita.reset@esempio.it', 'credenziali');
        const pwRitaNuova = passwordDi(credRita[2] || {});
        passwordViste.push(pwRitaNuova);
        vero(reRita.stato === 'inviata' && credRita.length === 3
            && credRita[2].testo.indexOf('Questa email sostituisce le precedenti: la password che avevi ricevuto prima non è più valida.') >= 0,
        '"Reinvia" del gestore: di nuovo le credenziali di Milano, «Questa email sostituisce le precedenti...»');
        vero((await entra('rita.reset@esempio.it', pwRitaMilano, '10.62.0.6')).stato === 401 && (await entra('rita.reset@esempio.it', pwRitaNuova, '10.62.0.7')).stato === 200
            && (await entra('rita.reset@esempio.it', pwRitaNapoli, '10.62.0.9')).stato === 200,
            '...e infatti la password di Milano di prima non vale più, quella nuova sì; quella di Napoli resta (un altro account)');

        /* ---------- 14 ---------- */
        titolo('14. Email corretta dal gestore, iscrizione dal modulo con quella nuova, poi «Invia le credenziali» di Milano: al nuovo indirizzo, ogni evento il suo account');
        await D.crea(ctx, { idEvento: 'milano-2026', righe: [{ riga: 2, nome: 'Ugo', cognome: 'Cambio', email: 'ugo.vecchia@esempio.it' }] });
        await invio.accoda(ctx, { idEvento: 'milano-2026', chi: 'da-inviare' });
        await invio.avanzaCoda(ctx, { idEvento: 'milano-2026', budgetMs: 20000 });
        const pUgo = await profiloDi('ugo.vecchia@esempio.it');
        vero(postaA('ugo.vecchia@esempio.it', 'credenziali').length === 1, 'le credenziali di Milano vanno all\'indirizzo vecchio (sbagliato)');
        await D.operazionePartecipante(ctx, { uid: pUgo.uid, idEvento: 'milano-2026', operazione: 'correggi', nome: 'Ugo', cognome: 'Cambio', azienda: '', email: 'ugo.nuova@esempio.it' });
        vero((await profiloDi('ugo.nuova@esempio.it', 'milano-2026')).invii['milano-2026'].stato === 'da inviare', 'il gestore corregge l\'email: le credenziali di Milano tornano «da inviare»');
        await iscriviEConferma({ nome: 'Ugo', cognome: 'Cambio', email: 'ugo.nuova@esempio.it' });
        const credUgo = postaA('ugo.nuova@esempio.it', 'credenziali');
        const pwUgo = passwordDi(credUgo[0] || {});
        passwordViste.push(pwUgo);
        vero(credUgo.length === 1 && (await entra('ugo.nuova@esempio.it', pwUgo, '10.63.0.1')).stato === 200, 'Ugo si iscrive a Napoli dal modulo con l\'indirizzo nuovo e lo conferma: la password (la prima per quella casella), ed entra');
        await invio.accoda(ctx, { idEvento: 'milano-2026', chi: 'da-inviare' });
        await invio.avanzaCoda(ctx, { idEvento: 'milano-2026', budgetMs: 20000 });
        const pUgoDopo = await profiloDi('ugo.nuova@esempio.it', 'milano-2026');
        const credUgoMilano = postaA('ugo.nuova@esempio.it', 'credenziali').slice(1);
        const pwUgoMilano = passwordDi(credUgoMilano[0] || {});
        passwordViste.push(pwUgoMilano);
        vero(credUgoMilano.length === 1 && postaA('ugo.nuova@esempio.it', 'iscritto-anche').length === 0
            && pUgoDopo.invii['milano-2026'].stato === 'inviata' && pUgoDopo.invii['milano-2026'].tipo === 'credenziali'
            && credUgoMilano[0].testo.indexOf('Avevi già ricevuto') < 0 && credUgoMilano[0].testo.indexOf('sostituisce') < 0,
        'poi il gestore rimanda le credenziali di Milano: all\'indirizzo nuovo quelle del suo account di Milano, senza note (quella partita al vecchio indirizzo non conta)');
        const ugoN = await entra('ugo.nuova@esempio.it', pwUgo, '10.63.0.2');
        const ugoM = await entra('ugo.nuova@esempio.it', pwUgoMilano, '10.63.0.3');
        vero(ugoN.stato === 200 && ugoN.idEvento === 'napoli-2026' && ugoM.stato === 200 && ugoM.idEvento === 'milano-2026',
            '...la password di Napoli porta a Napoli, quella di Milano a Milano (due account)');

        /* ---------- 15 ---------- */
        titolo('15. La stessa email per due persone dello stesso evento: la seconda non entra nell\'account della prima (in eventi diversi, due account)');
        const INFO = 'info@studio-esempio.it';
        await iscriviEConferma({ nome: 'Carla', cognome: 'Prima', email: INFO });
        const pInfo = await profiloDi(INFO);
        const postaInfo = postaA(INFO).length;
        vero(pInfo && pInfo.nome === 'Carla' && postaInfo === 1, 'la prima (Carla Prima) ha il suo account e la sua password');
        passwordViste.push(passwordDi(postaA(INFO, 'credenziali')[0] || {}));
        const secondo = await iscrivi({ nome: 'Luigi', cognome: 'Secondo', email: INFO, azienda: 'Studio Esempio' });
        const pInfoDopo = await profiloDi(INFO);
        vero(secondo.corpo.ok === true && JSON.stringify(pInfoDopo) === JSON.stringify(pInfo) && postaA(INFO).length === postaInfo,
            'il secondo (Luigi Secondo, stessa email): il modulo risponde { ok: true }, l\'account di Carla non cambia di una virgola e non parte niente');
        const righeNapoli = async () => (await I.elencoDaVerificare(ctx, 'napoli-2026')).righe;
        let daVed = await righeNapoli();
        const rigaLuigi = daVed.find(r => r.nome === 'Luigi');
        vero(rigaLuigi && rigaLuigi.motivo === 'email-condivisa' && rigaLuigi.cognome === 'Secondo' && rigaLuigi.email === INFO && rigaLuigi.esistente === 'Carla Prima'
            && rigaLuigi.azienda === 'Studio Esempio' && rigaLuigi.origine === 'modulo' && rigaLuigi.volte === 1 && rigaLuigi.quando > Date.now() - 60000,
        'per il gestore, una riga «da verificare»: email-condivisa, chi si e\' iscritto e il nome sull\'account che c\'e\' gia\'', JSON.stringify(rigaLuigi));
        const doc = rigaLuigi ? (await ctx.db.collection('daVerificare').doc(rigaLuigi.id).get()).data() : {};
        vero(doc.idEvento === 'napoli-2026' && doc.origine === 'modulo' && doc.archiviato === false && doc.quando && typeof doc.quando.toMillis === 'function',
            'il documento daVerificare/{id}: evento, nome, cognome, email, motivo, quando, origine "modulo"');
        vero(righeLog.some(r => /\[diretta\] iscrizione dal modulo: \{"idEvento":"napoli-2026","esito":"email-condivisa"[^}]*"daVerificare":true/.test(r)),
            'il log dice evento ed esito (email-condivisa), senza dati personali');
        await iscrivi({ nome: 'Luigi', cognome: 'Secondo', email: INFO, azienda: 'Studio Esempio' });
        daVed = await righeNapoli();
        vero(daVed.filter(r => r.nome === 'Luigi').length === 1 && daVed.find(r => r.nome === 'Luigi').volte === 2 && postaA(INFO).length === postaInfo,
            'si iscrive di nuovo: la stessa riga (volte 2), ancora nessuna email');
        await conferma(INFO);
        daVed = await righeNapoli();
        vero(daVed.find(r => r.nome === 'Luigi').volte === 2 && postaA(INFO).length === postaInfo && JSON.stringify(await profiloDi(INFO)) === JSON.stringify(pInfo),
            'Luigi conferma la sua scheda: l\'account di Carla resta com\'era, nessuna email, e la riga non si riconta');
        // contro l'account di un'altra persona caricato per un altro evento (Milano)
        await D.crea(ctx, { idEvento: 'milano-2026', righe: [{ riga: 2, nome: 'Mario', cognome: 'Rossi', email: 'segreteria@esempio.it' }] });
        await invio.accoda(ctx, { idEvento: 'milano-2026', chi: 'da-inviare' });
        await invio.avanzaCoda(ctx, { idEvento: 'milano-2026', budgetMs: 20000 });
        passwordViste.push(passwordDi(postaA('segreteria@esempio.it', 'credenziali')[0] || {}));
        await iscrivi({ nome: 'Luisa', cognome: 'Verdi', email: 'segreteria@esempio.it' });
        const pSegr = await profiloDi('segreteria@esempio.it', 'milano-2026');
        const pLuisa = await profiloDi('segreteria@esempio.it', 'napoli-2026');
        vero(pSegr.nome === 'Mario' && pSegr.eventi.join() === 'milano-2026' && postaA('segreteria@esempio.it').length === 1
            && ((await ctx.auth.getUser(pSegr.uid)).customClaims || {}).eventi.join() === 'milano-2026',
        'Luisa Verdi con la segreteria@ di Mario Rossi (Milano): l\'account di Mario non cambia (solo Milano, permessi invariati), nessuna email');
        vero(pLuisa && pLuisa.uid !== pSegr.uid && pLuisa.nome === 'Luisa' && pLuisa.eventi.join() === 'napoli-2026' && pLuisa.invii['napoli-2026'].stato === 'da confermare',
            '...e Luisa ha il suo account di Napoli (ogni evento i suoi partecipanti): «da confermare», la password al clic');
        daVed = await righeNapoli();
        vero(!daVed.some(r => r.nome === 'Luisa'), '...nessuna riga «da verificare» per lei: un\'email di un altro evento non e\' un problema');
        // «Segna come vista»
        const arch = await I.archiviaDaVerificare(ctx, { idEvento: 'napoli-2026', id: rigaLuigi.id }, 'gestore@prova.it');
        const docArch = (await ctx.db.collection('daVerificare').doc(rigaLuigi.id).get()).data();
        daVed = await righeNapoli();
        vero(arch.id === rigaLuigi.id && !daVed.some(r => r.id === rigaLuigi.id) && docArch.archiviato === true && docArch.archiviatoDa === 'gestore@prova.it',
            '«Segna come vista»: la riga esce dall\'elenco (resta, archiviata, con chi l\'ha segnata)');
        const ancoraArch = await I.archiviaDaVerificare(ctx, { idEvento: 'napoli-2026', id: rigaLuigi.id }, 'altro@prova.it');
        let sbagliato = null, malformato = null;
        try { await I.archiviaDaVerificare(ctx, { idEvento: 'milano-2026', id: rigaLuigi.id }, 'gestore@prova.it'); } catch (e) { sbagliato = e; }
        try { await I.archiviaDaVerificare(ctx, { idEvento: 'napoli-2026', id: '../indirizzi/x' }, 'gestore@prova.it'); } catch (e) { malformato = e; }
        vero(ancoraArch.id === rigaLuigi.id && sbagliato && sbagliato.stato === 404 && malformato && malformato.stato === 400,
            'segnata due volte: va bene; la riga di un altro evento: 404; un id non valido: 400');
        vero((await I.elencoDaVerificare(ctx, 'milano-2026')).righe.length === 0, 'l\'elenco e\' per evento (Milano: niente)');

        /* ---------- 16 ---------- */
        titolo('16. Un indirizzo che il modulo del sito accetta e la diretta no');
        const STRANI = ['josé.garcia@esempio.it', 'mario.@esempio.it', 'mario@esempio.it.'];
        for (const e of STRANI) {
            const r = await iscrivi({ nome: 'Zeno', cognome: 'Strano', email: e });
            const schede = await studio().collection('iscrizioni').where('email', '==', e).get();
            vero(r.stato === 200 && r.corpo.ok === true && schede.size === 1 && !(await ctx.db.collection('indirizzi').doc(e).get()).exists && postaA(e).length === 0,
                JSON.stringify(e) + ': il modulo risponde { ok: true } e salva la scheda del sito; nessun account della diretta, nessuna email');
        }
        daVed = await righeNapoli();
        const nonValide = daVed.filter(r => r.motivo === 'email-non-valida');
        vero(nonValide.length === 3 && STRANI.every(e => nonValide.some(r => r.email === e && r.nome === 'Zeno' && r.cognome === 'Strano')),
            'e tre righe «da verificare» (email-non-valida), con l\'indirizzo come l\'ha scritto la persona: ' + nonValide.map(r => r.email).join(', '));
        vero(righeLog.some(r => /\[diretta\] iscrizione dal modulo: \{"idEvento":"napoli-2026","esito":"email-non-valida"/.test(r)), 'il log dice email-non-valida (senza l\'indirizzo)');

        /* ---------- 17 ---------- */
        titolo('17. I limiti del modulo pubblico (persistenti, nella diretta): contano al clic, quando parte l\'email');
        // una finestra oraria che sta per chiudersi azzererebbe i contatori a meta' prova: si aspetta che passi
        const restoOra = 3600000 - (Date.now() % 3600000);
        if (restoOra < 120000) { logVero('       (attesa di ' + Math.ceil(restoOra / 1000) + ' s: la finestra oraria dei limiti sta per cambiare)'); await pausa(restoOra + 1000); }
        // a) per rete: IPv6 diversi della stessa /64 contano insieme
        process.env.DIRETTA_MODULO_RETE_ORA = '3';
        const reteIscritti = [];
        for (let i = 0; i < 5; i++) {
            const email = 'rete' + i + '@esempio.it';
            await iscriviEConferma({ nome: 'Rete', cognome: 'N' + i, email: email }, { ip: '2001:db8:1:2:' + (i + 1) + '::1' });
            reteIscritti.push(await profiloDi(email));
        }
        const inviateRete = reteIscritti.filter(p => p && p.invii['napoli-2026'].stato === 'inviata').length;
        const trattenute = reteIscritti.filter(p => p && p.invii['napoli-2026'].stato === 'da inviare' && p.invii['napoli-2026'].errore === I.MOTIVO_TRATTENUTA);
        vero(reteIscritti.every(Boolean) && inviateRete === 3 && trattenute.length === 2 && postaA('rete3@esempio.it').length === 0 && postaA('rete4@esempio.it').length === 0,
            'DIRETTA_MODULO_RETE_ORA=3, cinque iscrizioni confermate da cinque IPv6 della stessa /64: tutte hanno l\'account, 3 password partono, 2 restano «da inviare» con il motivo per il gestore');
        await iscriviEConferma({ nome: 'Altra', cognome: 'Rete', email: 'altra.rete@esempio.it' }, { ip: '2001:db8:9:9::1' });
        vero(postaA('altra.rete@esempio.it', 'credenziali').length === 1, 'da un\'altra rete la password parte');
        passwordViste.push(passwordDi(postaA('altra.rete@esempio.it', 'credenziali')[0] || {}));
        vero(righeLog.some(r => /\[diretta\] conferma dell'indirizzo: \{"idEvento":"napoli-2026","esito":"gia-iscritto","invio":"","tipo":"","trattenuta":"rete"/.test(r))
            && righeLog.some(r => /\[diretta\] conferma dell'indirizzo: limite della rete raggiunto, la password non parte da sola: la manda il gestore \(napoli-2026\)/.test(r)),
        'il log dice che il limite della rete ha fermato la password (senza email, nomi, ne\' IP)');
        delete process.env.DIRETTA_MODULO_RETE_ORA;
        await invio.accoda(ctx, { idEvento: 'napoli-2026', chi: 'da-inviare' });
        await invio.avanzaCoda(ctx, { idEvento: 'napoli-2026', budgetMs: 20000 });
        vero(postaA('rete3@esempio.it', 'credenziali').length === 1 && postaA('rete4@esempio.it', 'credenziali').length === 1,
            'il gestore preme «Invia le credenziali»: le due trattenute ricevono la password');
        ['rete0', 'rete1', 'rete2', 'rete3', 'rete4'].forEach(n => passwordViste.push(passwordDi(postaA(n + '@esempio.it', 'credenziali')[0] || {})));
        // b) in tutto: il contatore dell'ora e' quello di tutte le iscrizioni con una password da mandare
        const contoOra = async () => Number(((await ctx.db.collection('limiti').doc('modulo_globale_' + Math.floor(Date.now() / 3600000)).get()).data() || {}).conteggio) || 0;
        process.env.DIRETTA_MODULO_ORA = String((await contoOra()) + 2);
        for (let i = 0; i < 3; i++) await iscriviEConferma({ nome: 'Tutti', cognome: 'N' + i, email: 'tutti' + i + '@esempio.it' });
        const tutti = await Promise.all([0, 1, 2].map(i => profiloDi('tutti' + i + '@esempio.it')));
        vero(tutti.every(Boolean) && tutti.filter(p => p.invii['napoli-2026'].stato === 'inviata').length === 2 && tutti[2].invii['napoli-2026'].stato === 'da inviare'
            && righeLog.some(r => /"trattenuta":"totale"/.test(r)) && righeLog.some(r => /limite orario complessivo raggiunto/.test(r)),
        'DIRETTA_MODULO_ORA: oltre il tetto orario complessivo (da reti diverse) l\'account si crea ma la password la manda il gestore');
        // la terza la manda il gestore (qui, prima di mettere il tetto del giorno qui sotto)
        await invio.accoda(ctx, { idEvento: 'napoli-2026', chi: 'da-inviare' });
        await invio.avanzaCoda(ctx, { idEvento: 'napoli-2026', budgetMs: 20000 });
        vero(postaA('tutti2@esempio.it', 'credenziali').length === 1, '...e con «Invia le credenziali» del gestore anche la terza riceve la password');
        [0, 1, 2].forEach(i => passwordViste.push(passwordDi(postaA('tutti' + i + '@esempio.it', 'credenziali')[0] || {})));
        process.env.DIRETTA_MODULO_ORA = '1000';
        // c) la parte del tetto giornaliero: con DIRETTA_MAX_GIORNO=10 il modulo arriva al 60% (6), il resto e' del gestore
        process.env.DIRETTA_MAX_GIORNO = '10';
        const contatoreOggi = async () => Number(((await ctx.db.collection('contatori').doc('giorno-' + C.dataRoma(Date.now()).replace(/-/g, '')).get()).data() || {}).inviate) || 0;
        const usateOggi = await contatoreOggi();
        vero(usateOggi === 0, 'il contatore del giorno parte da 0 (fin qui nessun tetto)');
        for (let i = 0; i < 8; i++) await iscriviEConferma({ nome: 'Quota', cognome: 'N' + i, email: 'quota' + i + '@esempio.it' });
        const quota = await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(i => profiloDi('quota' + i + '@esempio.it')));
        const partite = quota.filter(p => p.invii['napoli-2026'].stato === 'inviata').length;
        const inCodaQ = quota.filter(p => p.invii['napoli-2026'].stato === 'in coda' && p.invii['napoli-2026'].automatica === true);
        vero(partite === 6 && inCodaQ.length === 2 && await contatoreOggi() === 6,
            'DIRETTA_MAX_GIORNO=10, otto iscrizioni dal modulo: 6 password partono subito (60%), 2 restano «in coda» (automatiche)');
        await D.crea(ctx, { idEvento: 'napoli-2026', righe: [{ riga: 2, nome: 'Gina', cognome: 'Gestore', email: 'gina.gestore@esempio.it' }] });
        await invio.accoda(ctx, { idEvento: 'napoli-2026', chi: 'da-inviare' });
        const cronQ = await invio.giroCron(ctx, { budgetMs: 60000 });
        const cQ = cronQ.code.find(c => c.idEvento === 'napoli-2026') || {};
        const quotaDopo = await Promise.all(inCodaQ.map(p => profiloDi(p.emailNorm)));
        vero(postaA('gina.gestore@esempio.it', 'credenziali').length === 1 && quotaDopo.every(p => p.invii['napoli-2026'].stato === 'in coda') && cQ.limiteGiorno === true,
            'il cron: le credenziali del gestore partono (Gina), le 2 del modulo no (oltre la sua parte: aspettano domani)');
        passwordViste.push(passwordDi(postaA('gina.gestore@esempio.it', 'credenziali')[0] || {}));
        await A.passwordDimenticata(ctx, { email: 'quota0@esempio.it', ip: '10.66.0.1' });
        vero(postaA('quota0@esempio.it', 'reimpostazione').length === 1, '«Password dimenticata?» di un iscritto parte ancora (il modulo non ha preso il posto delle reimpostazioni)');
        process.env.DIRETTA_MAX_GIORNO = '0';
        await invio.giroCron(ctx, { budgetMs: 60000 });
        vero(inCodaQ.every(p => postaA(p.emailNorm, 'credenziali').length === 1), 'il giorno dopo (qui: tetto tolto) il cron manda anche le due del modulo');
        quota.forEach(p => passwordViste.push(passwordDi(postaA(p.emailNorm, 'credenziali')[0] || {})));
        delete process.env.DIRETTA_MODULO_ORA;

        /* ---------- 17 bis ---------- */
        titolo('17 bis. Prima la conferma, poi la password: i casi');
        // a) due clic insieme sulla stessa scheda: una email
        await iscrivi({ nome: 'Dino', cognome: 'Doppioclic', email: 'dino.doppioclic@esempio.it' });
        const schedaDino = (await schedeConEmail('dino.doppioclic@esempio.it'))[0];
        const clicDino = await Promise.all([confermaScheda(schedaDino.id), confermaScheda(schedaDino.id)]);
        vero(clicDino.every(r => r.stato === 200 && r.corpo.ok === true) && postaA('dino.doppioclic@esempio.it', 'credenziali').length === 1,
            'due clic nello stesso istante sulla stessa conferma: una sola email di credenziali');
        passwordViste.push(passwordDi(postaA('dino.doppioclic@esempio.it', 'credenziali')[0] || {}));
        // b) il clic che arriva PRIMA dell'account: lo crea il clic, e l'iscrizione che arriva dopo non manda niente
        const prenotaVeraB = D.prenotaPersona;
        D.prenotaPersona = async () => { throw Object.assign(new Error('14 UNAVAILABLE: la diretta non risponde ancora (prova)'), { code: 14 }); };
        try { await iscrivi({ nome: 'Vera', cognome: 'Veloce', email: 'vera.veloce@esempio.it' }); } finally { D.prenotaPersona = prenotaVeraB; }
        vero(!(await profiloDi('vera.veloce@esempio.it')), 'Vera si iscrive, ma il lavoro della diretta non e\' ancora arrivato: nessun account');
        const clicVera = await conferma('vera.veloce@esempio.it');
        const pVera = await profiloDi('vera.veloce@esempio.it');
        vero(clicVera.corpo.ok === true && pVera && pVera.invii['napoli-2026'].stato === 'inviata' && postaA('vera.veloce@esempio.it', 'credenziali').length === 1,
            'Vera clicca la conferma: l\'account lo crea il clic, e parte la password');
        passwordViste.push(passwordDi(postaA('vera.veloce@esempio.it', 'credenziali')[0] || {}));
        const tardiva = await I.dalModulo({ nome: 'Vera', cognome: 'Veloce', email: 'vera.veloce@esempio.it', pagina: ETICHETTA_NAPOLI });
        vero(tardiva.esito === 'gia-iscritto' && postaA('vera.veloce@esempio.it').length === 1 && (await profiloDi('vera.veloce@esempio.it')).invii['napoli-2026'].stato === 'inviata',
            'il lavoro dell\'iscrizione che arriva DOPO il clic: gia\' iscritta, la voce resta «inviata», nessuna seconda email');
        // c) «Invia le credenziali» non raggiunge chi aspetta la conferma; i conteggi della scheda Email
        await iscrivi({ nome: 'Sandro', cognome: 'Senzaclic', email: 'sandro.senzaclic@esempio.it' });
        await iscrivi({ nome: 'Irene', cognome: 'Senzaclic', email: 'irene.senzaclic@esempio.it' });
        const statoEmail = await invio.statoCoda(ctx, { idEvento: 'napoli-2026' });
        vero(statoEmail.conteggi['da confermare'] >= 2, 'nella scheda Email il conteggio «da confermare»: ' + statoEmail.conteggi['da confermare']);
        const accTutti = await invio.accoda(ctx, { idEvento: 'napoli-2026', chi: 'da-inviare' });
        await invio.avanzaCoda(ctx, { idEvento: 'napoli-2026', budgetMs: 20000 });
        vero(postaA('sandro.senzaclic@esempio.it').length === 0 && (await profiloDi('sandro.senzaclic@esempio.it')).invii['napoli-2026'].stato === 'da confermare',
            '«Invia le credenziali a chi non le ha ancora» non li raggiunge (' + accTutti.accodate + ' in coda): restano «da confermare»');
        // d) il clic a interruttore spento: niente, resta «da confermare»
        await D.cambiaIscrizioni(ctx, { idEvento: 'napoli-2026', iscrizioniAutomatiche: false });
        const clicSpento = await conferma('sandro.senzaclic@esempio.it');
        vero(clicSpento.corpo.ok === true && postaA('sandro.senzaclic@esempio.it').length === 0 && (await profiloDi('sandro.senzaclic@esempio.it')).invii['napoli-2026'].stato === 'da confermare',
            'Sandro conferma mentre l\'interruttore e\' spento: la conferma del sito va, ma la diretta non manda niente (resta «da confermare»)');
        await D.cambiaIscrizioni(ctx, { idEvento: 'napoli-2026', iscrizioniAutomatiche: true });
        // e) «Invia anche a loro»: il gestore le manda a chi non ha confermato
        const accLoro = await invio.accoda(ctx, { idEvento: 'napoli-2026', chi: 'da-confermare' });
        await invio.avanzaCoda(ctx, { idEvento: 'napoli-2026', budgetMs: 20000 });
        vero(accLoro.accodate >= 2 && postaA('sandro.senzaclic@esempio.it', 'credenziali').length === 1 && postaA('irene.senzaclic@esempio.it', 'credenziali').length === 1,
            '«Invia anche a loro» (accoda \'da-confermare\'): Sandro e Irene ricevono la password (' + accLoro.accodate + ' in coda)');
        ['sandro', 'irene'].forEach(n => passwordViste.push(passwordDi(postaA(n + '.senzaclic@esempio.it', 'credenziali')[0] || {})));
        await conferma('irene.senzaclic@esempio.it');
        vero(postaA('irene.senzaclic@esempio.it').length === 1, 'Irene clicca dopo: nessuna seconda email');
        // f) il gestore corregge l'email di chi aspetta la conferma: la manda lui
        await iscrivi({ nome: 'Carlo', cognome: 'Refuso', email: 'carlo.refuso@esmepio.it' });
        const pRefuso = await profiloDi('carlo.refuso@esmepio.it');
        await D.operazionePartecipante(ctx, { uid: pRefuso.uid, idEvento: 'napoli-2026', operazione: 'correggi', nome: 'Carlo', cognome: 'Refuso', azienda: '', email: 'carlo.refuso@esempio.it' });
        vero(pRefuso.invii['napoli-2026'].stato === 'da confermare' && (await profiloDi('carlo.refuso@esempio.it')).invii['napoli-2026'].stato === 'da inviare',
            'un indirizzo scritto male nel modulo, corretto dal gestore: le credenziali passano «da inviare» (le manda il gestore)');
        let accSbagliato = null;
        try { await invio.accoda(ctx, { idEvento: 'napoli-2026', chi: 'tutti' }); } catch (e) { accSbagliato = e; }
        vero(accSbagliato && accSbagliato.stato === 400, 'una scelta che non esiste per «email-accoda»: 400');

        /* ---------- 18 ---------- */
        titolo('18. La conferma del sito a chi si iscrive online');
        const confOnline = MNGB.confermaSito({ nome: 'Luca', cognome: 'Nuovo', email: 'luca.nuovo@esempio.it', pagina: ETICHETTA_NAPOLI, data: '26/09/2026 10:00:00', modalita: 'online' }, 'https://esempio.it/completa');
        const FRASE_ONLINE = 'Per seguire la diretta riceverai un\'email con la password per entrare (se non è già arrivata, arriverà prima dell\'evento). Non trovi l\'email? Controlla nella cartella Spam o Promozioni e segna il mittente come sicuro.';
        vero(confOnline.testo.indexOf(FRASE_ONLINE) >= 0 && confOnline.html.indexOf('riceverai un') >= 0 && !/Qualche giorno prima|collegamento e le istruzioni/.test(confOnline.testo + confOnline.html),
            'online: «' + FRASE_ONLINE + '» (niente date promesse, niente «collegamento e istruzioni qualche giorno prima»)');
        const FRASE_ONLINE_CONFERMA = 'Conferma il tuo indirizzo dal pulsante qui sopra: la password per entrare nella diretta arriva con un\'email a parte, dopo la conferma o comunque prima dell\'evento (se non è già arrivata). Non trovi l\'email? Controlla nella cartella Spam o Promozioni e segna il mittente come sicuro.';
        const confOnlineBottone = MNGB.confermaSito({ nome: 'Luca', cognome: 'Nuovo', email: 'luca.nuovo@esempio.it', pagina: ETICHETTA_NAPOLI, data: '26/09/2026 10:00:00', modalita: 'online' }, 'https://esempio.it/completa', 'https://esempio.it/conferma_email/?d=x&t=y');
        vero(confOnlineBottone.testo.indexOf(FRASE_ONLINE_CONFERMA) >= 0 && confOnlineBottone.testo.indexOf(FRASE_ONLINE) < 0,
            'online, con il pulsante di conferma: «' + FRASE_ONLINE_CONFERMA.split(':')[0] + ': ...» (vera sia con l\'invio automatico acceso sia spento)');
        const invitoOnline = MNGB.invitoIngresso({ nome: 'Luca', cognome: 'Nuovo', pagina: ETICHETTA_NAPOLI, evento: { titolo: 'Napoli' }, modalita: 'online' }, 'https://esempio.it/completa');
        vero(/password che riceverai con un'email a parte \(se non è già arrivata, arriverà prima dell'evento\)/.test(invitoOnline.testo), '«Indirizzo confermato» (online): la password con un\'email a parte, senza date promesse');
        const confSala = MNGB.confermaSito({ nome: 'Luca', cognome: 'Nuovo', email: 'luca.nuovo@esempio.it', pagina: ETICHETTA_NAPOLI, data: '26/09/2026 10:00:00', modalita: 'presenza' }, 'https://esempio.it/completa');
        vero(/Il tuo posto è riservato\./.test(confSala.testo) && confSala.testo.indexOf('password') < 0, 'in sala: il testo di sempre («Il tuo posto è riservato.»)');

        /* ---------- 7 bis ---------- */
        titolo('7 bis. Un evento terminato');
        await iscrivi({ nome: 'Teo', cognome: 'Prima', email: 'teo.prima@esempio.it' });
        await D.cambiaStato(ctx, { idEvento: 'napoli-2026', stato: 'terminato' });
        await iscrivi({ nome: 'Tea', cognome: 'Tardi', email: 'tea.tardi@esempio.it' });
        vero(!(await profiloDi('tea.tardi@esempio.it')), 'a evento terminato il modulo non crea piu\' account');
        await conferma('teo.prima@esempio.it');
        vero(postaA('teo.prima@esempio.it').length === 0 && (await profiloDi('teo.prima@esempio.it')).invii['napoli-2026'].stato === 'da confermare',
            'Teo, iscritto prima, conferma a evento terminato: non parte niente');

        /* ---------- 7 ter ---------- */
        titolo('7 ter. Un evento terminato con la differita attiva: chi si iscrive dopo la guarda');
        /* Per vedere la differita bisogna essere iscritti: con la modalita'
           differita attiva (eventi.differita) l'evento concluso prende
           ancora le iscrizioni dal modulo, e le credenziali parlano della
           differita (accettaIscrizioni, M.credenziali). */
        await ctx.db.collection('eventi').doc('napoli-2026').update({ differita: true });
        const RIC = require(path.join(SERVIZIO, 'lib/diretta-riconcilia'));
        vero((await RIC._interni.eventiAccesi(ctx)).some(e => e.id === 'napoli-2026'), 'la riconciliazione guarda di nuovo Napoli (terminato, con la differita attiva)');
        await iscrivi({ nome: 'Tea', cognome: 'Tardi', email: 'tea.tardi@esempio.it' });
        const pTea = await profiloDi('tea.tardi@esempio.it');
        vero(pTea && pTea.invii['napoli-2026'].stato === 'da confermare' && postaA('tea.tardi@esempio.it').length === 0,
            'Tea si iscrive di nuovo, a evento terminato con la differita attiva: l\'account c\'e\' (da confermare), nessuna email prima del clic');
        await conferma('tea.tardi@esempio.it');
        const credTea = postaA('tea.tardi@esempio.it', 'credenziali');
        const pwTea = passwordDi(credTea[0] || {});
        vero(credTea.length === 1 && /^Le tue credenziali per la differita - Next Generation Business 2026 · Napoli$/.test(credTea[0].oggetto)
            && /\nGuarda la differita: \S+\/diretta\/\?e=napoli-2026\n/.test(credTea[0].testo) && !/Accedi alla diretta/.test(credTea[0].testo) && !!pwTea,
            'Tea conferma: riceve «Le tue credenziali per la differita», con la password e «Guarda la differita»', credTea[0] && credTea[0].oggetto);
        passwordViste.push(pwTea);
        vero((await entra('tea.tardi@esempio.it', pwTea)).stato === 200, 'con quelle credenziali Tea entra (e guarda la differita)');
        // la differita tolta: si torna a «terminato, niente»
        await ctx.db.collection('eventi').doc('napoli-2026').update({ differita: false });
        await iscrivi({ nome: 'Ugo', cognome: 'Tardi', email: 'ugo.tardi@esempio.it' });
        vero(!(await profiloDi('ugo.tardi@esempio.it')) && !(await RIC._interni.eventiAccesi(ctx)).some(e => e.id === 'napoli-2026'),
            'tolta la differita, il modulo non iscrive piu\' a Napoli e la riconciliazione non lo guarda piu\'');
        const acc = I.accettaIscrizioni;
        const ORA = Date.now();
        vero(acc({ stato: 'programmato', fine: ORA + 1000 }, ORA) && !acc({ stato: 'terminato' }, ORA) && acc({ stato: 'terminato', differita: true }, ORA)
            && !acc({ stato: 'in_onda', fine: ORA - 1000 }, ORA) && acc({ stato: 'in_onda', fine: ORA - 1000, differita: true }, ORA) && !acc({ stato: 'terminato', differita: 'true' }, ORA),
        'accettaIscrizioni: prima della fine si\'; dopo, solo con differita === true');

        /* ---------- 19 ---------- */
        titolo('19. La riconciliazione: nessuna iscrizione online resta senza password perche\' il servizio non ha risposto');
        /* Un evento nuovo (Torino), cosi' si vede solo quello che succede qui
           (Napoli e' terminato: la riconciliazione non lo guarda piu'). Le
           schede sono "vecchie abbastanza" da subito (attesa 0). */
        process.env.DIRETTA_RICONCILIA_ATTESA_MS = '0';
        const TORINO = 'torino-2026';
        const ETICHETTA_TORINO = 'Torino 5 Novembre 2026 - Iscrizione';
        const iscriviTorino = (dati, opz) => iscrivi(Object.assign({ pagina: ETICHETTA_TORINO, percorso: '/torino_novembre_2026/' }, dati), opz);
        const schedaDi = async email => {
            const s = await studio().collection('iscrizioni').where('email', '==', email).get();
            return s.docs.map(d => Object.assign({ id: d.id }, d.data())).sort((a, b) => a.ricevuto.toMillis() - b.ricevuto.toMillis());
        };
        const torinoDi = g => (g && g.riconciliazione && g.riconciliazione.eventi.find(e => e.idEvento === TORINO)) || {};
        await D.salvaEvento(ctx, Object.assign({ nuovo: true, id: TORINO }, EV, { titolo: 'Evento di Torino', data: giornoFra(33), paginaEvento: '/torino_novembre_2026/' }));
        await iscriviTorino({ nome: 'Tina', cognome: 'Prima', email: 'tina.prima@esempio.it' });
        vero(!(await profiloDi('tina.prima@esempio.it')) && (await schedaDi('tina.prima@esempio.it')).length === 1,
            'Tina si iscrive online a Torino con l\'interruttore ancora spento: la scheda del sito c\'e\', l\'account della diretta no');
        await pausa(50);
        const primaAccensione = Date.now();
        const accTorino = await D.cambiaIscrizioni(ctx, { idEvento: TORINO, iscrizioniAutomatiche: true });
        const risTorino = (await ctx.db.collection('eventiRiservati').doc(TORINO).get()).data();
        vero(accTorino.iscrizioniAutomatiche === true && accTorino.iscrizioniAutomaticheDa >= primaAccensione && accTorino.iscrizioniAutomaticheDa <= Date.now()
            && risTorino.iscrizioniAutomaticheDa && typeof risTorino.iscrizioniAutomaticheDa.toMillis === 'function',
        'acceso l\'interruttore: il momento si salva (eventiRiservati.iscrizioniAutomaticheDa) e l\'evento lo dice alla gestione (iscrizioniAutomaticheDa)');
        await D.salvaEvento(ctx, { id: TORINO, luogo: 'Torino centro' });
        const risTorino2 = (await ctx.db.collection('eventiRiservati').doc(TORINO).get()).data();
        vero(risTorino2.iscrizioniAutomaticheDa && risTorino2.iscrizioniAutomaticheDa.isEqual(risTorino.iscrizioniAutomaticheDa),
            'salvare di nuovo l\'evento (acceso) non sposta il momento dell\'accensione');
        const clicTina = await conferma('tina.prima@esempio.it');
        vero(clicTina.corpo.ok === true && !(await profiloDi('tina.prima@esempio.it')) && postaA('tina.prima@esempio.it').length === 0
            && righeLog.some(r => /\[diretta\] conferma dell'indirizzo: \{"idEvento":"torino-2026","esito":"prima-accensione"/.test(r)),
        'Tina conferma DOPO l\'accensione: la sua scheda e\' di prima, e non parte da sola nemmeno al clic (la carica il gestore)');
        // il servizio della diretta che non risponde: la prenotazione (una transazione su Firestore) fallisce
        const prenotaVera = D.prenotaPersona;
        const guasti = [];
        D.prenotaPersona = async () => { throw Object.assign(new Error('14 UNAVAILABLE: il Firestore della diretta non risponde (prova)'), { code: 14 }); };
        const clicGuasti = [];
        try {
            for (const [n, c] of [['Gino', 'Guasto'], ['Lara', 'Guasto'], ['Anna', 'Annullata'], ['Ilaria', 'Guasto']]) {
                guasti.push(await iscriviTorino({ nome: n, cognome: c, email: n.toLowerCase() + '.' + c.toLowerCase() + '@esempio.it' }));
            }
            // Gino e Lara confermano subito, mentre la diretta e' ancora giu'; Ilaria non conferma
            for (const e of ['gino.guasto', 'lara.guasto']) clicGuasti.push(await conferma(e + '@esempio.it'));
        } finally { D.prenotaPersona = prenotaVera; }
        const nomiGuasti = ['gino.guasto', 'lara.guasto', 'anna.annullata', 'ilaria.guasto'];
        const schedeGuaste = await Promise.all(nomiGuasti.map(e => schedaDi(e + '@esempio.it')));
        const accountGuasti = await Promise.all(nomiGuasti.map(e => profiloDi(e + '@esempio.it')));
        vero(guasti.every(r => r.stato === 200 && r.corpo.ok === true) && clicGuasti.every(r => r.stato === 200 && r.corpo.ok === true)
            && schedeGuaste.every(s => s.length === 1 && s[0].modalita === 'online') && accountGuasti.every(p => !p)
            && schedeGuaste[0][0].emailConfermata && schedeGuaste[1][0].emailConfermata && !schedeGuaste[3][0].emailConfermata,
        'il servizio della diretta fallisce durante dalModulo e durante il clic: il modulo e la conferma rispondono { ok: true }, le quattro schede sono nel progetto del sito (Gino e Lara confermate), nessun account');
        vero(righeLog.some(r => /\[diretta\] iscrizione dal modulo non riuscita: [^@]*UNAVAILABLE: il Firestore della diretta non risponde/.test(r))
            && righeLog.some(r => /\[diretta\] conferma dell'indirizzo non riuscita: [^@]*UNAVAILABLE/.test(r)), 'il log lo dice (senza dati personali)');
        // altre schede che la riconciliazione deve lasciare stare
        await iscrivi({ nome: 'Olga', cognome: 'Altrove', email: 'olga.altrove@esempio.it', pagina: 'Milano 20 Novembre 2026 - Iscrizione', percorso: '/milano_2026/' });
        await iscriviTorino({ nome: 'Pietro', cognome: 'Presente', email: 'pietro.presente@esempio.it', modalita: 'presenza' });
        await iscriviTorino({ nome: 'Gina', cognome: 'Giusta', email: 'gina.giusta@esempio.it' });
        await conferma('gina.giusta@esempio.it');
        const credGina = postaA('gina.giusta@esempio.it', 'credenziali');
        passwordViste.push(passwordDi(credGina[0] || {}));
        vero(credGina.length === 1 && !(await profiloDi('olga.altrove@esempio.it')) && !(await profiloDi('pietro.presente@esempio.it')),
            'Gina (servizio a posto) conferma e riceve subito la password; Olga (un altro evento, spento) e Pietro (in sala) nessun account');
        // Anna annulla dal collegamento della conferma PRIMA che la riconciliazione passi
        const idAnna = (await schedaDi('anna.annullata@esempio.it'))[0].id;
        const annulloAnna = await completa(idAnna, [{ annulla: true }]);
        vero(annulloAnna.stato === 200 && annulloAnna.corpo.ok === true && !!(await schedaDi('anna.annullata@esempio.it'))[0].annullato,
            'Anna annulla dal collegamento della conferma: la sua scheda e\' annullata (e nella diretta non c\'era niente da togliere)');

        // i limiti: il limite orario complessivo lascia passare UNA iscrizione
        const restoOra19 = 3600000 - (Date.now() % 3600000);
        if (restoOra19 < 120000) { logVero('       (attesa di ' + Math.ceil(restoOra19 / 1000) + ' s: la finestra oraria dei limiti sta per cambiare)'); await pausa(restoOra19 + 1000); }
        process.env.DIRETTA_MODULO_ORA = String((await contoOra()) + 1);
        const giro1 = await invio.giroCron(ctx, { budgetMs: 60000 });
        const r1 = torinoDi(giro1);
        const pGino = await profiloDi('gino.guasto@esempio.it');
        const credGino = postaA('gino.guasto@esempio.it', 'credenziali');
        passwordViste.push(passwordDi(credGino[0] || {}));
        vero(r1.iscritte === 1 && r1.limite === 'totale' && pGino && pGino.eventi.join() === TORINO && pGino.origine === 'modulo' && credGino.length === 1
            && pGino.invii[TORINO].stato === 'inviata' && !(await profiloDi('lara.guasto@esempio.it')),
        'un giro del cron (DIRETTA_MODULO_ORA: una sola ancora): Gino (aveva confermato) ha l\'account e la password (nello stesso giro, dalla coda); Lara no, il limite orario ferma la riconciliazione',
        JSON.stringify(r1));
        vero((await entra('gino.guasto@esempio.it', passwordDi(credGino[0] || {}), '10.71.0.1')).stato === 200, 'con quella password Gino entra');
        vero(righeLog.some(r => /\[diretta\] riconciliazione: \{"idEvento":"torino-2026","lette":1,"iscritte":1[^}]*"limite":"totale"/.test(r))
            && righeLog.some(r => /limite orario delle password automatiche raggiunto, si riprende al giro dopo \(torino-2026\)/.test(r)),
        'il log dice evento, numeri e limite (nessun dato personale)');
        // il 60% del tetto giornaliero: le password della riconciliazione sono del modulo
        process.env.DIRETTA_MODULO_ORA = '1000';
        process.env.DIRETTA_MAX_GIORNO = '10';
        const rifOggi = ctx.db.collection('contatori').doc('giorno-' + C.dataRoma(Date.now()).replace(/-/g, ''));
        await rifOggi.set({ inviate: 6 }, { merge: true });
        const giro2 = await invio.giroCron(ctx, { budgetMs: 60000 });
        const r2 = torinoDi(giro2);
        const pLara = await profiloDi('lara.guasto@esempio.it');
        const pIlaria = await profiloDi('ilaria.guasto@esempio.it');
        const coda2 = giro2.code.find(c => c.idEvento === TORINO) || {};
        vero(r2.iscritte === 2 && r2.gia === 1 && r2.ignorate === 3 && pLara && pLara.invii[TORINO].stato === 'in coda' && pLara.invii[TORINO].automatica === true
            && postaA('lara.guasto@esempio.it').length === 0 && coda2.limiteGiorno === true,
        'il giro dopo (limite orario libero, ma il modulo ha gia\' usato il suo 60% del tetto del giorno): Lara ha l\'account, la password resta in coda (automatica); '
            + 'Gina (gia\' iscritta) niente; Anna (annullata), Olga (altro evento) e Pietro (in sala) lasciate stare', JSON.stringify(r2));
        vero(pIlaria && pIlaria.invii[TORINO].stato === 'da confermare' && postaA('ilaria.guasto@esempio.it').length === 0,
            'Ilaria, che non ha confermato: il giro le crea l\'account «da confermare», e nessuna email');
        process.env.DIRETTA_MAX_GIORNO = '0';
        const primaGiro3 = leggiPosta().length;
        const giro3 = await invio.giroCron(ctx, { budgetMs: 60000 });
        const credLara = postaA('lara.guasto@esempio.it', 'credenziali');
        passwordViste.push(passwordDi(credLara[0] || {}));
        vero(torinoDi(giro3).lette === 0 && credLara.length === 1 && leggiPosta().length === primaGiro3 + 1,
            'tolto il tetto (il giorno dopo): la coda manda la password a Lara; la riconciliazione non rilegge niente (lette: ' + torinoDi(giro3).lette + ')');
        const primaGiro4 = leggiPosta().length;
        const giro4 = await invio.giroCron(ctx, { budgetMs: 60000 });
        vero(torinoDi(giro4).lette === 0 && torinoDi(giro4).iscritte === 0 && leggiPosta().length === primaGiro4, 'un altro giro: niente di nuovo, nessuna email');
        // Ilaria conferma adesso (il servizio risponde): la password parte al clic
        await conferma('ilaria.guasto@esempio.it');
        const credIlaria = postaA('ilaria.guasto@esempio.it', 'credenziali');
        passwordViste.push(passwordDi(credIlaria[0] || {}));
        vero(credIlaria.length === 1 && (await entra('ilaria.guasto@esempio.it', passwordDi(credIlaria[0] || {}), '10.71.0.2')).stato === 200,
            'Ilaria conferma il suo indirizzo: la password parte al clic, ed entra');
        /* Il clic PERSO di chi ha gia' l'account (Leo): la prima passata ha gia'
           letto la sua scheda; il clic non arriva alla diretta; la ritrova la
           seconda passata, quella delle schede confermate. */
        await iscriviTorino({ nome: 'Leo', cognome: 'Perso', email: 'leo.perso@esempio.it' });
        await invio.giroCron(ctx, { budgetMs: 60000 });
        vero((await profiloDi('leo.perso@esempio.it')).invii[TORINO].stato === 'da confermare', 'Leo iscritto (servizio a posto): «da confermare»');
        D.prenotaPersona = async () => { throw Object.assign(new Error('14 UNAVAILABLE: il Firestore della diretta non risponde (prova)'), { code: 14 }); };
        try { await conferma('leo.perso@esempio.it'); } finally { D.prenotaPersona = prenotaVera; }
        vero(postaA('leo.perso@esempio.it').length === 0 && (await profiloDi('leo.perso@esempio.it')).invii[TORINO].stato === 'da confermare',
            'Leo conferma mentre la diretta non risponde: il clic non arriva, ancora «da confermare»');
        const giroLeo = await invio.giroCron(ctx, { budgetMs: 60000 });
        const credLeo = postaA('leo.perso@esempio.it', 'credenziali');
        passwordViste.push(passwordDi(credLeo[0] || {}));
        vero(credLeo.length === 1 && torinoDi(giroLeo).conferme && torinoDi(giroLeo).conferme.inCoda === 1 && torinoDi(giroLeo).lette === 0,
            'il giro dopo, la seconda passata (le schede confermate) ritrova il clic di Leo: in coda e partita nello stesso giro', JSON.stringify(torinoDi(giroLeo)));
        const giroLeo2 = await invio.giroCron(ctx, { budgetMs: 60000 });
        vero(postaA('leo.perso@esempio.it').length === 1 && (torinoDi(giroLeo2).conferme || {}).lette === 0, 'e un altro giro non la rilegge');
        // la conferma d'ufficio (pregresso) non manda niente
        await iscriviTorino({ nome: 'Pina', cognome: 'Pregresso', email: 'pina.pregresso@esempio.it' });
        const pregresso = await CONFERMA_EMAIL.pregresso(studio(), { filtro: 'torino', da: 'prova@esempio.it' });
        const giroPina = await invio.giroCron(ctx, { budgetMs: 60000 });
        vero(pregresso.corpo.segnate >= 1 && (await schedaDi('pina.pregresso@esempio.it'))[0].emailConfermata.come === 'pregresso'
            && postaA('pina.pregresso@esempio.it').length === 0 && (await profiloDi('pina.pregresso@esempio.it')).invii[TORINO].stato === 'da confermare'
            && (torinoDi(giroPina).conferme || {}).lette >= 1 && (torinoDi(giroPina).conferme || {}).inCoda === 0,
        'la conferma d\'ufficio dell\'amministratore (pregresso): la seconda passata la legge e la lascia stare, a Pina non parte niente', JSON.stringify(torinoDi(giroPina)));
        vero(['gino.guasto', 'lara.guasto', 'gina.giusta', 'ilaria.guasto', 'leo.perso'].every(e => postaA(e + '@esempio.it').length === 1),
            'Gino, Lara, Gina, Ilaria e Leo: una email a testa (la password una volta sola), nessuna email in piu\'');
        vero(!(await profiloDi('tina.prima@esempio.it')) && !(await profiloDi('anna.annullata@esempio.it')) && !(await profiloDi('olga.altrove@esempio.it'))
            && !(await profiloDi('pietro.presente@esempio.it')) && postaA('tina.prima@esempio.it').length === 0,
        'ignorate: la scheda di prima dell\'accensione (Tina), quella annullata (Anna), quella di un altro evento (Olga), quella in sala (Pietro)');
        const statoRic = (await ctx.db.collection('riconciliazioni').doc(TORINO).get()).data() || {};
        const schedaPina = (await schedaDi('pina.pregresso@esempio.it'))[0];
        const schedaLeo = (await schedaDi('leo.perso@esempio.it'))[0];
        vero(statoRic.cursore && statoRic.cursore.isEqual(schedaPina.ricevuto) && statoRic.da && statoRic.da.isEqual(risTorino.iscrizioniAutomaticheDa)
            && statoRic.daConferme === risTorino.iscrizioniAutomaticheDa.toMillis() && statoRic.segnoConferme > schedaLeo.emailConfermata.quando
            && !/@|esempio/.test(JSON.stringify(statoRic)),
        'riconciliazioni/torino-2026 ricorda fino a dove e\' arrivata (il `ricevuto` dell\'ultima scheda letta, e il millisecondo dell\'ultima conferma) e da quando; niente indirizzi (solo impronte)');
        // la chiave del sito che manca, la lettura che fallisce: si salta, il resto del cron va avanti
        const chiaveSito = process.env.FIREBASE_SERVICE_ACCOUNT;
        delete process.env.FIREBASE_SERVICE_ACCOUNT;
        let senzaSito = null;
        try { senzaSito = await invio.giroCron(ctx, { budgetMs: 60000 }); } finally { process.env.FIREBASE_SERVICE_ACCOUNT = chiaveSito; }
        vero(senzaSito && senzaSito.riconciliazione && senzaSito.riconciliazione.saltata === 'sito-non-configurato'
            && righeLog.some(r => /\[diretta\] riconciliazione: manca la chiave del progetto del sito/.test(r)),
        'senza la chiave del sito la riconciliazione salta (lo dice il log una volta) e il cron va avanti');
        const schedeVere = S.schedeDal;
        S.schedeDal = async () => { throw new Error('7 PERMISSION_DENIED: lettura non riuscita per mario@esempio.it (prova)'); };
        let lettura = null;
        try { lettura = await invio.giroCron(ctx, { budgetMs: 60000 }); } finally { S.schedeDal = schedeVere; }
        vero(lettura && torinoDi(lettura).errore === true && righeLog.some(r => /\[diretta\] riconciliazione di torino-2026 non riuscita \(si riprova al giro dopo\): 7 PERMISSION_DENIED: lettura non riuscita per <email>/.test(r)),
            'la lettura del sito che fallisce: si salta questo giro, il log non scrive l\'indirizzo, il cron va avanti');

        /* ---------- 20 ---------- */
        titolo('20. Chi annulla dal sito esce da solo dall\'evento della diretta');
        const AUTH_REST = 'http://127.0.0.1:' + PORTA_AUTH + '/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=finta';
        // l'accesso vero, poi il token del browser (con i permessi di quel momento)
        const tokenBrowser = async (email, password, ip) => {
            const e = await A.entra(ctx, { email: email, password: password, ip: ip, userAgent: 'prova' });
            const r = await fetch(AUTH_REST, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: e.token, returnSecureToken: true }) });
            return (await r.json()).idToken;
        };
        const eventiNelToken = tok => (JSON.parse(Buffer.from(String(tok).split('.')[1] || '', 'base64url').toString('utf8') || '{}').eventi) || [];
        // la lettura che fa la pagina dal browser, con le regole vere: lo stato HTTP
        const leggeEvento = async (tok, idEvento) => (await fetch('http://127.0.0.1:' + PORTA_FS + '/v1/projects/' + PROGETTO + '/databases/(default)/documents/eventi/' + idEvento,
            { headers: { Authorization: 'Bearer ' + tok } })).status;
        const sessioneDi = async uid => (await ctx.db.collection('sessioni').doc(uid).get()).data() || {};
        const righeTorino = async () => (await I.elencoDaVerificare(ctx, TORINO)).righe;

        // Marta: iscritta, conferma, password ricevuta, entrata; poi annulla
        await iscriviTorino({ nome: 'Marta', cognome: 'Ritiro', email: 'marta.ritiro@esempio.it' });
        await conferma('marta.ritiro@esempio.it');
        const pwMarta = passwordDi(postaA('marta.ritiro@esempio.it', 'credenziali')[0] || {});
        passwordViste.push(pwMarta);
        const tokMarta = await tokenBrowser('marta.ritiro@esempio.it', pwMarta, '10.72.0.1');
        vero(eventiNelToken(tokMarta).indexOf(TORINO) >= 0 && await leggeEvento(tokMarta, TORINO) === 200, 'Marta entra: il suo token dice Torino e dal browser legge l\'evento (regole vere)');
        const idMarta = (await schedaDi('marta.ritiro@esempio.it'))[0].id;
        const annulloMarta = await completa(idMarta, [{ annulla: true }]);
        let pMarta = await profiloDi('marta.ritiro@esempio.it');
        vero(annulloMarta.stato === 200 && annulloMarta.corpo.ok === true && pMarta.eventi.indexOf(TORINO) < 0
            && pMarta.annullatoDalSito && typeof pMarta.annullatoDalSito[TORINO].toMillis === 'function' && pMarta.invii[TORINO].stato === 'inviata',
        'Marta annulla dal collegamento della conferma: Torino esce dal suo account, sul profilo resta quando (annullatoDalSito); le credenziali gia\' partite restano come storia');
        const claimsMarta = ((await ctx.auth.getUser(pMarta.uid)).customClaims || {}).eventi || [];
        vero(claimsMarta.indexOf(TORINO) < 0 && ((await sessioneDi(pMarta.uid)).eventiTolti || []).indexOf(TORINO) >= 0 && (await sessioneDi(pMarta.uid)).stato === 'attivo',
            'i permessi del suo account non hanno piu\' Torino; sessioni/{uid}.eventiTolti lo dice alle regole (l\'account resta attivo)');
        vero(eventiNelToken(tokMarta).indexOf(TORINO) >= 0 && await leggeEvento(tokMarta, TORINO) === 403,
            'con il token di PRIMA (che dice ancora Torino, e vale fino a un\'ora) le regole non le fanno piu\' leggere l\'evento: 403');
        let rMarta = (await righeTorino()).find(r => r.email === 'marta.ritiro@esempio.it');
        vero(rMarta && rMarta.motivo === 'annullata-dal-sito' && rMarta.origine === 'sito' && rMarta.nome === 'Marta' && rMarta.cognome === 'Ritiro' && !rMarta.esistente,
            'per il gestore una riga «da verificare» annullata-dal-sito (origine sito)', JSON.stringify(rMarta));
        vero(righeLog.some(r => /\[diretta\] annullata dal sito: \{"idEvento":"torino-2026","esito":"ritirato","credenzialiCancellate":false\}/.test(r)), 'il log dice evento ed esito, senza dati personali');
        let entraMarta = await entra('marta.ritiro@esempio.it', pwMarta, '10.72.0.2');
        vero(entraMarta.stato === 403 && entraMarta.codice === 'nessun-evento', 'e all\'accesso: «Non risulti iscritto a nessuna diretta» (403 nessun-evento)');

        // Nino: le credenziali non ancora partite (Brevo fermo: restano in coda); annulla
        process.env.DIRETTA_POSTA_ERRORE_ACCOUNT = '1';
        await iscriviTorino({ nome: 'Nino', cognome: 'Coda', email: 'nino.coda@esempio.it' });
        await conferma('nino.coda@esempio.it');
        delete process.env.DIRETTA_POSTA_ERRORE_ACCOUNT;
        vero((await profiloDi('nino.coda@esempio.it')).invii[TORINO].stato === 'in coda', 'Nino si iscrive e conferma con Brevo fermo: le sue credenziali sono "in coda"');
        const idNino = (await schedaDi('nino.coda@esempio.it'))[0].id;
        await completa(idNino, [{ annulla: true }]);
        const pNino = await profiloDi('nino.coda@esempio.it');
        vero(pNino.eventi.indexOf(TORINO) < 0 && !(pNino.invii || {})[TORINO] && righeLog.some(r => /"esito":"ritirato","credenzialiCancellate":true/.test(r)),
            'Nino annulla: fuori da Torino, e le credenziali non ancora partite sono cancellate');
        const giroDopo = await invio.giroCron(ctx, { budgetMs: 60000 });
        pMarta = await profiloDi('marta.ritiro@esempio.it');
        vero(postaA('nino.coda@esempio.it').length === 0 && (await profiloDi('nino.coda@esempio.it')).eventi.indexOf(TORINO) < 0 && pMarta.eventi.indexOf(TORINO) < 0
            && torinoDi(giroDopo).iscritte === 0,
        'il giro del cron dopo: a Nino non parte niente, e la riconciliazione non rimette nell\'evento ne\' lui ne\' Marta (schede annullate)', JSON.stringify(torinoDi(giroDopo)));

        /* Rea: iscritta, NON conferma, annulla: le credenziali «da confermare»
           si cancellano; il clic sulla scheda annullata non manda niente.
           Poi toglie l'annullamento (interruttore acceso) senza aver
           confermato: rientra «da confermare», e la password parte al clic. */
        await iscriviTorino({ nome: 'Rea', cognome: 'Senzaclic', email: 'rea.senzaclic@esempio.it' });
        const idRea = (await schedaDi('rea.senzaclic@esempio.it'))[0].id;
        await completa(idRea, [{ annulla: true }]);
        let pRea = await profiloDi('rea.senzaclic@esempio.it');
        vero(pRea.eventi.indexOf(TORINO) < 0 && !(pRea.invii || {})[TORINO] && postaA('rea.senzaclic@esempio.it').length === 0,
            'Rea annulla prima di confermare: fuori da Torino, le credenziali «da confermare» cancellate');
        await completa(idRea, [{ nome: 'Rea', cognome: 'Senzaclic', email: 'rea.senzaclic@esempio.it', azienda: 'Prova srl' }]);
        pRea = await profiloDi('rea.senzaclic@esempio.it');
        vero(pRea.eventi.indexOf(TORINO) >= 0 && pRea.invii[TORINO].stato === 'da confermare' && postaA('rea.senzaclic@esempio.it').length === 0,
            'toglie l\'annullamento senza aver confermato: di nuovo in Torino, «da confermare», nessuna email');
        await conferma('rea.senzaclic@esempio.it');
        passwordViste.push(passwordDi(postaA('rea.senzaclic@esempio.it', 'credenziali')[0] || {}));
        vero(postaA('rea.senzaclic@esempio.it', 'credenziali').length === 1, '...e al clic la password');
        // Ivo: iscritto, annulla, POI clicca la conferma della scheda annullata: niente
        await iscriviTorino({ nome: 'Ivo', cognome: 'Annullato', email: 'ivo.annullato@esempio.it' });
        await completa((await schedaDi('ivo.annullato@esempio.it'))[0].id, [{ annulla: true }]);
        const clicIvo = await conferma('ivo.annullato@esempio.it');
        const pIvo = await profiloDi('ivo.annullato@esempio.it');
        vero(clicIvo.corpo.ok === true && pIvo.eventi.indexOf(TORINO) < 0 && postaA('ivo.annullato@esempio.it').length === 0,
            'Ivo annulla e poi clicca la conferma della scheda annullata: la diretta non manda niente');

        // Sofia: iscritta DUE volte dal modulo (due schede); ne annulla una
        await iscriviTorino({ nome: 'Sofia', cognome: 'Doppia', email: 'sofia.doppia@esempio.it' });
        await iscriviTorino({ nome: 'Sofia', cognome: 'Doppia', email: 'sofia.doppia@esempio.it' });
        await conferma('sofia.doppia@esempio.it');
        passwordViste.push(passwordDi(postaA('sofia.doppia@esempio.it', 'credenziali')[0] || {}));
        const schedeSofia = await schedaDi('sofia.doppia@esempio.it');
        await completa(schedeSofia[0].id, [{ annulla: true }]);
        vero(schedeSofia.length === 2 && (await profiloDi('sofia.doppia@esempio.it')).eventi.indexOf(TORINO) >= 0
            && !(await righeTorino()).some(r => r.email === 'sofia.doppia@esempio.it'),
        'Sofia, iscritta due volte, annulla una delle due schede: l\'altra e\' ancora attiva, resta nella diretta (nessuna riga)');

        // un altro posto dello stesso ordine (~p2), con la sua email, caricato dal gestore
        await iscriviTorino({ nome: 'Elena', cognome: 'Ordine', email: 'elena.ordine@esempio.it' });
        await conferma('elena.ordine@esempio.it');
        passwordViste.push(passwordDi(postaA('elena.ordine@esempio.it', 'credenziali')[0] || {}));
        const idElena = (await schedaDi('elena.ordine@esempio.it'))[0].id;
        await studio().collection('iscrizioni').doc(idElena).update({ partecipanti: 2 });
        const ELENA = { nome: 'Elena', cognome: 'Ordine', email: 'elena.ordine@esempio.it', azienda: 'Prova srl' };
        await completa(idElena, [ELENA, { nome: 'Fabio', cognome: 'Figlio', email: 'fabio.figlio@esempio.it', azienda: 'Prova srl' }]);
        await D.crea(ctx, { idEvento: TORINO, righe: [{ riga: 2, nome: 'Fabio', cognome: 'Figlio', email: 'fabio.figlio@esempio.it' }] });
        vero((await profiloDi('fabio.figlio@esempio.it')).invii[TORINO].stato === 'da inviare', 'Fabio, secondo posto dell\'ordine di Elena, caricato dal gestore: "da inviare"');
        await completa(idElena, [ELENA, { annulla: true }]);
        const pFabio = await profiloDi('fabio.figlio@esempio.it');
        const rFabio = (await righeTorino()).find(r => r.email === 'fabio.figlio@esempio.it');
        vero(pFabio.eventi.indexOf(TORINO) < 0 && !(pFabio.invii || {})[TORINO] && rFabio && rFabio.motivo === 'annullata-dal-sito'
            && (await profiloDi('elena.ordine@esempio.it')).eventi.indexOf(TORINO) >= 0 && postaA('fabio.figlio@esempio.it').length === 0,
        'Elena annulla il posto di Fabio: Fabio esce da Torino (credenziali "da inviare" cancellate, una riga per il gestore); Elena resta');

        // riattivazione con l'interruttore acceso: Marta torna dentro
        const primaMarta = postaA('marta.ritiro@esempio.it').length;
        const riMarta = await completa(idMarta, [{ nome: 'Marta', cognome: 'Ritiro', email: 'marta.ritiro@esempio.it', azienda: 'Prova srl' }]);
        pMarta = await profiloDi('marta.ritiro@esempio.it');
        const credMarta = postaA('marta.ritiro@esempio.it', 'credenziali');
        const pwMarta2 = passwordDi(credMarta[1] || {});
        passwordViste.push(pwMarta2);
        vero(riMarta.corpo.ok === true && pMarta.eventi.indexOf(TORINO) >= 0 && !(pMarta.annullatoDalSito || {})[TORINO]
            && ((await sessioneDi(pMarta.uid)).eventiTolti || []).indexOf(TORINO) < 0
            && postaA('marta.ritiro@esempio.it').length === primaMarta + 1 && credMarta.length === 2 && postaA('marta.ritiro@esempio.it', 'iscritto-anche').length === 0
            && /non è più valida/.test(credMarta[1].testo),
        'Marta toglie l\'annullamento (interruttore acceso; la sua scheda era confermata): di nuovo in Torino, via il segno dell\'annullamento e l\'evento da eventiTolti; '
            + 'le arrivano subito le credenziali di Torino, con una password nuova e la nota che quella di prima non vale più');
        const tokMarta2 = await tokenBrowser('marta.ritiro@esempio.it', pwMarta2, '10.72.0.3');
        vero(tokMarta2 && await leggeEvento(tokMarta2, TORINO) === 200, 'con la password nuova rientra, e legge di nuovo l\'evento');
        vero((await entra('marta.ritiro@esempio.it', pwMarta, '10.72.0.4')).stato === 401, '...e quella di prima non vale più');

        // riattivazione con l'interruttore spento: solo una riga per il gestore
        const spentoTorino = await D.cambiaIscrizioni(ctx, { idEvento: TORINO, iscrizioniAutomatiche: false });
        vero(spentoTorino.iscrizioniAutomatiche === false && spentoTorino.iscrizioniAutomaticheDa === null
            && !('iscrizioniAutomaticheDa' in (await ctx.db.collection('eventiRiservati').doc(TORINO).get()).data()),
        'spento l\'interruttore, il momento dell\'accensione non c\'e\' piu\'');
        await completa(idNino, [{ nome: 'Nino', cognome: 'Coda', email: 'nino.coda@esempio.it', azienda: 'Prova srl' }]);
        const rNino = (await righeTorino()).filter(r => r.email === 'nino.coda@esempio.it');
        vero((await profiloDi('nino.coda@esempio.it')).eventi.indexOf(TORINO) < 0 && postaA('nino.coda@esempio.it').length === 0
            && rNino.some(r => r.motivo === 'riattivata-dal-sito' && r.origine === 'sito') && rNino.some(r => r.motivo === 'annullata-dal-sito'),
        'Nino toglie l\'annullamento con l\'interruttore spento: non rientra da solo, nessuna email; per il gestore la riga riattivata-dal-sito (accanto a quella dell\'annullamento)');
        // le righe viste restano nel database
        const archiviata = await I.archiviaDaVerificare(ctx, { idEvento: TORINO, id: rMarta.id }, 'gestore@prova.it');
        const docVista = (await ctx.db.collection('daVerificare').doc(archiviata.id).get()).data();
        vero(docVista && docVista.archiviato === true && docVista.motivo === 'annullata-dal-sito' && !(await righeTorino()).some(r => r.id === rMarta.id),
            '«Segna come vista»: la riga esce dall\'elenco ma resta nel database (archiviata, con chi l\'ha vista)');
        // la riconciliazione non riscrive una riga gia' vista: una scheda con l'email di un'altra persona, due volte
        await D.cambiaIscrizioni(ctx, { idEvento: TORINO, iscrizioniAutomatiche: true });
        await iscriviTorino({ nome: 'Carlo', cognome: 'Collega', email: 'gina.giusta@esempio.it' });
        const rCarlo = (await righeTorino()).find(r => r.nome === 'Carlo');
        await I.archiviaDaVerificare(ctx, { idEvento: TORINO, id: rCarlo.id }, 'gestore@prova.it');
        await invio.giroCron(ctx, { budgetMs: 60000 });
        const docCarlo = (await ctx.db.collection('daVerificare').doc(rCarlo.id).get()).data();
        vero(rCarlo.motivo === 'email-condivisa' && docCarlo.archiviato === true && docCarlo.volte === 1,
            'una riga «email di un\'altra persona» gia\' vista: il giro della riconciliazione che rilegge quella scheda non la riapre');

        /* ---------- 21 ---------- */
        titolo('21. La stampa degli Ascolti: chi si è collegato, con i dati della sua iscrizione');
        const ASC = require(path.join(SERVIZIO, 'lib/diretta-ascolti'));
        const STAMPA = 'stampa-2026';
        await D.salvaEvento(ctx, Object.assign({ nuovo: true, id: STAMPA }, EV, { titolo: 'Webinar della stampa', data: giornoFra(60), paginaEvento: '/stampa_prova_2026/' }));
        const inizioStampa = (await ctx.db.collection('eventi').doc(STAMPA).get()).data().inizio.toMillis();
        const TS = admin.firestore.Timestamp;
        const QUI = 'Stampa Prova 2026 - Iscrizione', ALTROVE = ETICHETTA_NAPOLI;
        const giorni = n => inizioStampa - n * 86400000;
        /* le persone: presenza (secondi, ultimo; idEvento se non e' questo) e schede del sito */
        const gente = [
            { uid: 'st-anna', secondi: 1200, schede: [{ pagina: QUI, ruolo: 'Titolare', telefono: '+39 333 000 0001', azienda: 'Anna Srl', profilo: 'impresa', settore: 'industria', dimensione: '2-10', interessi: 'Merito creditizio, Finanza agevolata', ricevuto: giorni(20), data: '20/11/2026' }] },
            { uid: 'st-bruno', secondi: 0, ultimo: inizioStampa - 10 * 60000, schede: [
                { pagina: QUI, ruolo: 'CFO', telefono: '+39 333 000 0002', ricevuto: giorni(30) },
                { pagina: ALTROVE, ruolo: 'Ruolo di Napoli', telefono: '+39 333 000 0092', ricevuto: giorni(2) }] },
            { uid: 'st-carla', secondi: 30, schede: [{ pagina: ALTROVE, ruolo: 'Consulente', telefono: '+39 333 000 0003', profilo: 'nuovo-valore', ricevuto: giorni(40) }] },
            { uid: 'st-dario', secondi: 600, schede: [
                { pagina: QUI, ruolo: 'Annullata', ricevuto: giorni(1), annullato: true },
                { pagina: QUI, ruolo: 'Valida', telefono: '+39 333 000 0004', ricevuto: giorni(15) }] },
            { uid: 'st-elena', secondi: 900, schede: [] },
            { uid: 'st-fabio', secondi: 0, ultimo: inizioStampa - 2 * 3600000, schede: [{ pagina: QUI, ruolo: 'Prima del tempo', ricevuto: giorni(10) }] },
            { uid: 'st-gina', secondi: 600, idEvento: 'napoli-2026', schede: [{ pagina: QUI, ruolo: 'Altro evento', ricevuto: giorni(10) }] },
            { uid: 'st-ugo', presenza: false, schede: [{ pagina: QUI, ruolo: 'Mai entrato', ricevuto: giorni(10) }] }
        ];
        for (let k = 0; k < 35; k++) {
            const n = String(k).padStart(2, '0');
            gente.push({ uid: 'st-x' + n, secondi: 60 + k, schede: [{ pagina: QUI, ruolo: 'Ruolo x' + n, telefono: '+39 333 100 00' + n, ricevuto: giorni(5) }] });
        }
        const emailStampa = uid => uid.replace(/^st-/, 'stampa.') + '@esempio.it';
        let lotto = ctx.db.batch(), nelLotto = 0;
        const scrivi = async (rif, dati) => { lotto.set(rif, dati); if (++nelLotto >= 400) { await lotto.commit(); lotto = ctx.db.batch(); nelLotto = 0; } };
        for (const g of gente) {
            await scrivi(ctx.db.collection('partecipanti').doc(g.uid), { email: emailStampa(g.uid), emailNorm: emailStampa(g.uid), nome: g.uid, cognome: 'Prova', eventi: [STAMPA], stato: 'attivo' });
            if (g.presenza !== false) {
                const ev = g.idEvento || STAMPA;
                await scrivi(ctx.db.collection('presenze').doc(ev + '_' + g.uid), {
                    idEvento: ev, uid: g.uid, secondi: g.secondi, ultimo: TS.fromMillis(g.ultimo != null ? g.ultimo : inizioStampa + 40 * 60000)
                });
            }
        }
        await lotto.commit();
        const lottoSito = studio().batch();
        gente.forEach(g => g.schede.forEach(x => lottoSito.set(studio().collection('iscrizioni').doc(), Object.assign({
            email: emailStampa(g.uid), nome: g.uid, cognome: 'Prova', azienda: 'Azienda ' + g.uid, modalita: 'online', privacy: true
        }, x, { ricevuto: TS.fromMillis(x.ricevuto) }))));
        await lottoSito.commit();
        const prima = (await studio().collection('iscrizioni').get()).size;
        const primaDiretta = (await ctx.db.collection('partecipanti').get()).size;

        const rS = await ASC.iscrizioniCollegati(ctx, STAMPA);
        const perUid = new Map(rS.persone.map(x => [x.uid, x]));
        vero(rS.sito === true && rS.collegati === 40 && rS.persone.length === 39,
            'collegati 40 (minuti in onda, o la pagina aperta da mezz\'ora prima), 39 con una scheda del sito (40 indirizzi letti in due lotti, 30 + 10)',
            JSON.stringify({ sito: rS.sito, collegati: rS.collegati, persone: rS.persone.length }));
        const sAnna = perUid.get('st-anna') || {};
        vero(sAnna.ruolo === 'Titolare' && sAnna.telefono === '+39 333 000 0001' && sAnna.azienda === 'Anna Srl' && sAnna.profilo === 'Impresa'
            && sAnna.settore === 'Industria e manifattura' && sAnna.dimensione === 'Da 2 a 10 mln' && sAnna.interessi === 'Merito creditizio, Finanza agevolata'
            && sAnna.iscritto === giorni(20) && sAnna.data === '20/11/2026' && sAnna.altraPagina === false && !('email' in anna) && !('pagina' in anna),
        'Anna: ruolo, telefono, azienda, interessi, quando si è iscritta; profilo, settore e fatturato con le etichette leggibili (niente email né pagina: la pagina ha gia\' l\'email)', JSON.stringify(sAnna));
        vero((perUid.get('st-bruno') || {}).ruolo === 'CFO' && perUid.get('st-bruno').altraPagina === false,
            'Bruno (collegato 10 minuti prima dell\'inizio, iscritto anche a un altro evento, piu\' di recente): vale la scheda di questo evento');
        vero((perUid.get('st-carla') || {}).ruolo === 'Consulente' && perUid.get('st-carla').altraPagina === true && perUid.get('st-carla').profilo === 'nuovo-valore',
            'Carla (solo la scheda di un altro evento): quella, segnata altraPagina; un valore senza etichetta resta com\'e\'');
        vero((perUid.get('st-dario') || {}).ruolo === 'Valida' && perUid.get('st-dario').telefono === '+39 333 000 0004',
            'Dario: la scheda annullata (piu\' recente) perde contro quella valida');
        vero(['st-elena', 'st-fabio', 'st-gina', 'st-ugo'].every(u => !perUid.has(u)),
            'fuori: Elena (collegata, senza scheda), Fabio (uscito due ore prima dell\'inizio), Gina (collegata a un altro evento), Ugo (mai entrato)');
        vero(Array.from({ length: 35 }, (_, k) => String(k).padStart(2, '0')).every(n => (perUid.get('st-x' + n) || {}).ruolo === 'Ruolo x' + n),
            'i 35 dei lotti: ognuno con la sua scheda');
        vero((await studio().collection('iscrizioni').get()).size === prima && (await ctx.db.collection('partecipanti').get()).size === primaDiretta
            && (await ctx.db.collection('iscrizioni').limit(1).get()).empty,
        'niente si scrive: le schede del sito sono quelle di prima, nella diretta nessuna scheda');
        vero(righeLog.some(r => r === '[diretta-ascolti] stampa {"idEvento":"' + STAMPA + '","collegati":40,"conScheda":39}')
            && !righeLog.some(r => /^\[diretta-ascolti\] stampa/.test(r) && /@|Titolare|\+39/.test(r)),
        'il log dice solo l\'evento e i numeri');
        const chiaveStudio = process.env.FIREBASE_SERVICE_ACCOUNT;
        delete process.env.FIREBASE_SERVICE_ACCOUNT;
        let senzaChiave;
        try { senzaChiave = await ASC.iscrizioniCollegati(ctx, STAMPA); } finally { process.env.FIREBASE_SERVICE_ACCOUNT = chiaveStudio; }
        vero(senzaChiave && senzaChiave.sito === false && senzaChiave.persone.length === 0, 'senza la chiave dello studio: { sito: false }, nessuna persona');
        let nonCe = null;
        try { await ASC.iscrizioniCollegati(ctx, 'evento-che-non-c-e'); } catch (e) { nonCe = e; }
        vero(nonCe && nonCe.stato === 404, 'un evento che non c\'e\': 404');
        vero(S.LOTTO_EMAIL === 30 && (await S.schedePerEmail([' STAMPA.ANNA@esempio.it ', 'stampa.anna@esempio.it', '', null])).length === 1,
            'schedePerEmail: indirizzi in minuscolo e senza spazi, doppioni e vuoti tolti');

        /* ---------- 11 ---------- */
        titolo('11. Separazione, password, log, testi');
        const nelloStudio = await Promise.all(['partecipanti', 'indirizzi', 'eventi'].map(c => studio().collection(c).limit(1).get()));
        vero(nelloStudio.every(s => s.empty), 'nel progetto dello studio nessun dato della diretta (partecipanti, indirizzi, eventi)');
        vero((await ctx.db.collection('iscrizioni').limit(1).get()).empty, 'nel progetto della diretta nessuna scheda del sito');
        const utentiStudio = await admin.app().auth().listUsers(10).catch(() => ({ users: [] }));
        vero(utentiStudio.users.length === 0, 'nessun account creato nel progetto dello studio');
        const password = passwordViste.filter(Boolean);
        vero(password.length >= 6, 'password lette dalla posta: ' + password.length);
        const tuttoFirestore = JSON.stringify((await ctx.db.collection('partecipanti').get()).docs.map(d => d.data()))
            + JSON.stringify((await ctx.db.collection('code').get()).docs.map(d => d.data()))
            + JSON.stringify((await studio().collection('iscrizioni').get()).docs.map(d => d.data()));
        vero(password.every(pw => tuttoFirestore.indexOf(pw) < 0), 'nessuna password in chiaro in Firestore (partecipanti, code, schede)');
        const log = righeLog.join('\n');
        vero(password.every(pw => log.indexOf(pw) < 0), 'nessuna password nei log (' + righeLog.length + ' righe)');
        const logDiretta = righeLog.filter(r => /diretta/i.test(r)).join('\n');
        vero(!/@esempio\.it/i.test(logDiretta), 'nessun indirizzo email nei log della diretta');
        vero(/\[diretta\] iscrizione dal modulo: \{"idEvento":"napoli-2026","esito":"creato","invio":"da confermare"/.test(log)
            && /\[diretta\] conferma dell'indirizzo: \{"idEvento":"napoli-2026","esito":"gia-iscritto","invio":"inviata"/.test(log), 'il log dice evento ed esiti (senza dati personali)');
        const tutta = leggiPosta();
        vero(tutta.length > 0 && tutta.every(m => !/nome utente|nomeutente/i.test(m.oggetto + m.html + m.testo)), 'in nessuna email compare un "nome utente" (' + tutta.length + ' email)');
        vero(tutta.every(m => m.testo.indexOf(FRASE_SPAM) >= 0), 'in tutte: «' + FRASE_SPAM + '»');
        vero(tutta.every(m => !/@utenti\.diretta\./.test(m.a)), 'nessuna email verso gli indirizzi tecnici');
    } catch (e) {
        erroreVero(e);
        rossi++;
    } finally {
        console.log = logVero;
        console.error = erroreVero;
        logVero('\n' + verdi + ' verdi, ' + rossi + ' rossi');
        await fermaEmulatori(emulatori);
        try { smtpFinto.close(); } catch (_) { /* gia' chiuso */ }
        process.exit(rossi ? 1 : 0);
    }
})();
