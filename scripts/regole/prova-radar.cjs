/* ============================================================
   PROVA NEL BROWSER: IL RADAR BANDI, DALL'INIZIO ALLA FINE
   ------------------------------------------------------------
   Mette insieme i pezzi veri: la newsletter di presentazione
   preparata nell'area riservata, la pagina /bandi/radar/ aperta in
   un browser, il servizio email (email-service/api) e un database di
   prova con le regole di sicurezza (gli emulatori di Firebase:
   niente tocca il database vero, i dati sono inventati, la posta
   non parte e resta nell'elenco `posta`).

       cd scripts/regole && npm install && npx playwright install chromium
       npm run prova-radar

   L'unica cosa finta, oltre alla posta, e' Cloudflare: la casella
   "non sono un robot" nel browser e la sua verifica dal servizio
   rispondono da qui. Il controllo del servizio pero' e' ACCESO
   (TURNSTILE_SECRET), e un gettone sbagliato viene respinto.

   COSA DIMOSTRA.
   1. L'amministratore prepara la newsletter dalla scheda "Radar
      Bandi" e se ne manda una prova: nella mail c'e' il pulsante
      che porta al questionario.
   2. Il cliente apre quel collegamento, compila il questionario
      (l'investimento, i dati dell'impresa, i recapiti) e lo invia:
      la richiesta e' in archivio.
   3. Partono le mail: l'avviso SOLO a chi smista le richieste (qui
      l'amministratore: RADAR_SMISTA), non agli altri referenti dei
      bandi; la ricevuta al cliente; la conferma dell'iscrizione alla
      newsletter dei bandi (che il cliente conferma dal suo
      collegamento).
   4. Nell'area l'amministratore vede la richiesta, segnata "Da
      smistare": la prende in carico, scrive una nota, abilita una
      collega. Finche' non decide, la collega non la vede. Poi la
      CONDIVIDE (con una conferma): solo adesso la mail della
      richiesta parte anche agli altri referenti.
   5. La collega abilitata lavora la richiesta ma non la elimina;
      chi non e' abilitato non la vede; nessuno la legge dal
      database scavalcando il servizio, e nessuno si abilita da se'.
   6. Le richieste riservate e il confronto con i bandi. L'amministratore
      fa partire il confronto: il bando riconducibile alla richiesta
      viene segnalato per email ai referenti. Poi riserva la richiesta
      a se': la collega abilitata non la vede piu' e non la cambia; il
      giorno dopo esce un bando nuovo e il lavoro programmato avvisa
      solo lui. Condivisa di nuovo, la richiesta torna di tutti (senza
      una seconda mail della richiesta) e il bando segnalato solo a
      lui arriva, al giro dopo, anche agli altri referenti.
   7. I collaboratori esterni. L'amministratore ne aggiunge uno da
      "Gestisci accessi": non diventa un utente dell'area, gli arriva
      la mail per impostare la password (un accesso creato prima da
      qualcun altro con il suo indirizzo smette di valere), entra e
      nel menu ha SOLO il Radar Bandi. Lavora la richiesta, ma dal database non legge e
      non scrive niente, le altre porte del servizio gli dicono di
      no, e non gestisce gli accessi. Una richiesta riservata non la
      vede. Sospeso o tolto, e' fuori.
   8. Il diario dei messaggi. L'amministratore scrive al cliente dalla
      scheda della richiesta: al cliente arriva una mail che lo avvisa
      (senza il testo), con il collegamento personale. Il cliente lo
      apre SENZA ACCESSO, legge e risponde dalla pagina: la risposta
      arriva per email a chi ha scritto, e nell'area la richiesta e'
      segnata "Risposta da leggere". Un collaboratore esterno scrive
      anche lui (il cliente ne legge il nome, non l'indirizzo ne' la
      societa') e da li' in poi le risposte arrivano a tutti e due,
      ciascuno con una mail sua. Una richiesta riservata la segue solo
      chi l'ha riservata, diario compreso. Il collegamento si puo'
      rigenerare (quello vecchio smette di aprire, il cliente se ne fa
      mandare uno nuovo dalla pagina) e dal database i diari non li
      legge nessuno.
   9. L'amministratore vede il lavoro di tutti ed elimina la
      richiesta: con lei se ne va il diario.
  10. I freni del servizio: robot, gettone sbagliato, consenso
      mancante, troppe richieste dallo stesso indirizzo.
   ============================================================ */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
// la verifica "non sono un robot" e' accesa come sul servizio vero: a Cloudflare risponde la prova (qui sotto)
process.env.TURNSTILE_SECRET = 'segreta-di-prova';
// il lavoro programmato del confronto con i bandi si chiama solo con questo segreto, come su Vercel
process.env.CRON_SECRET = 'segreto-del-lavoro-programmato';
// chi smista le richieste nuove (le riceve solo lui, e decide se riservarle a se' o condividerle): qui l'amministratore dello studio di prova
process.env.RADAR_SMISTA = 'admin@studio.it';
const { avvia, posta, admin } = require('./servizio-di-prova.cjs');
const REPO = path.join(__dirname, '../..');
const FB = path.join(__dirname, 'node_modules/firebase-web');
const PROGETTO = 'demo-regole', PW = 'Prova-123456!';
const LOCALE = 'http://127.0.0.1:8765';
const BASE = LOCALE + '/area-riservata/', SERVIZIO = 'http://127.0.0.1:8791/api/';
const SITO_VERO = 'https://nextgenerationbusiness.it', SERVIZIO_VERO = 'https://revilaw-email.vercel.app/api/';
const REGOLE = fs.readFileSync(path.join(REPO, 'area-riservata/firestore.rules'), 'utf8');
const RICHIESTE = require(path.join(REPO, 'email-service/lib/richieste-bandi.js'));
const GETTONE = 'gettone-di-prova';
// SCATTI=/una/cartella salva lungo la prova le schermate dei collaboratori esterni (per guardarle, non per verificarle)
const SCATTI = process.env.SCATTI || '';
const scatto = async (p, nome) => { if (SCATTI) await p.screenshot({ path: path.join(SCATTI, nome + '.png') }).catch(() => { }); };
const CLIENTE = 'lucia.bianchi@officine-bianchi.example';

let passate = 0, fallite = 0;
function verifica(cosa, ok, dett) {
    if (ok) { passate++; console.log('  ok  ' + cosa); return; }
    fallite++; console.log('  NO  ' + cosa + (dett !== undefined ? '\n        ' + String(JSON.stringify(dett)).slice(0, 900) : ''));
}

// ---------- Cloudflare, finto: dice si' solo al gettone della prova ----------
const chiesteACloudflare = [];
// i bandi "pubblicati sul sito" che il servizio legge per il confronto: finche' e' null, il file vero
let bandiDiProva = null;
function fileBandi(bandi) {
    return '(function () {\n    var TIPOLOGIE = { \'fondo-perduto\': \'Contributo a fondo perduto\' };\n'
        + '    var FINALITA = { \'energia\': \'Energia e sostenibilità\', \'investimenti\': \'Investimenti produttivi\', \'export\': \'Internazionalizzazione\' };\n'
        + '    var BANDI = ' + JSON.stringify(bandi, null, 4) + ';\n    window.BANDI = BANDI;\n})();\n';
}
const fetchVero = global.fetch;
global.fetch = async function (u, o) {
    if (bandiDiProva && /\/bandi\/dati\.js(\?|$)/.test(String(u))) return new Response(bandiDiProva, { status: 200, headers: { 'content-type': 'application/javascript; charset=utf-8' } });
    if (String(u).startsWith('https://challenges.cloudflare.com/turnstile/v0/siteverify')) {
        const c = new URLSearchParams(String((o && o.body) || ''));
        chiesteACloudflare.push({ segreta: c.get('secret'), gettone: c.get('response') });
        const buono = c.get('secret') === 'segreta-di-prova' && c.get('response') === GETTONE;
        return new Response(JSON.stringify(buono ? { success: true, action: 'bandi-radar' } : { success: false, 'error-codes': ['invalid-input-response'] }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return fetchVero(u, o);
};
const CASELLA_FINTA = 'window.turnstile = { render: function (el, o) { setTimeout(function () { o.callback(' + JSON.stringify(GETTONE) + '); }, 60); return "casella"; }, reset: function () {} };\n'
    + 'if (typeof window.ngbCaptchaRadar === "function") window.ngbCaptchaRadar();';

// ---------- file statici del sito ----------
const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
function sito() {
    return new Promise(ok => {
        const s = http.createServer((req, res) => {
            let p = decodeURIComponent(req.url.split('?')[0]);
            if (p.endsWith('/')) p += 'index.html';
            const file = path.join(REPO, p);
            if (!file.startsWith(REPO) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; res.end('no'); return; }
            res.setHeader('Content-Type', TIPI[path.extname(file)] || 'application/octet-stream');
            res.setHeader('Cache-Control', 'no-store');
            fs.createReadStream(file).pipe(res);
        });
        s.listen(8765, '127.0.0.1', () => ok(s));
    });
}
async function regole(testo) {
    const r = await fetchVero('http://127.0.0.1:8189/emulator/v1/projects/' + PROGETTO + ':securityRules', { method: 'PUT', body: JSON.stringify({ rules: { files: [{ content: testo }] } }) });
    if (!r.ok) throw new Error('regole non caricate: ' + r.status + ' ' + (await r.text()).slice(0, 300));
}

// ---------- lo studio di prova ----------
const UTENTI = {
    'admin@studio.it': { ruolo: 'admin', nome: 'Admin Di Prova' },
    'anna@studio.it': { ruolo: 'procuratore', nome: 'Anna Bianchi' },     // sara' abilitata al Radar dall'amministratore
    'elena@studio.it': { ruolo: 'qualita', nome: 'Elena Verdi' }          // non abilitata
};
async function semina() {
    const db = admin.firestore();
    const metti = (nome, v) => db.collection('archivio').doc(nome).set({ json: JSON.stringify(v), da: 'semina' });
    await metti('persone', [
        { id: 'p1', nome: 'Bianchi', nomeProprio: 'Anna', email: 'anna@studio.it', attivo: true, team: true },
        { id: 'p2', nome: 'Verdi', nomeProprio: 'Elena', email: 'elena@studio.it', attivo: true, qualita: true }
    ]);
    await metti('incarichi', []); await metti('fattureStato', {}); await metti('audit', []);
    await metti('controlliQualita', []); await metti('richieste', []); await metti('firmeEmail', {});
    await metti('comunicazioni', []); await metti('rating', []);
    for (const [email, d] of Object.entries(UTENTI)) {
        await db.collection('utenti').doc(email).set(Object.assign({ attivo: true, creato: 1 }, d));
        await admin.auth().createUser({ email: email, password: PW, emailVerified: true });
    }
}
async function finche(condizione, ms) {
    const fine = Date.now() + (ms || 10000);
    while (Date.now() < fine) { if (await condizione()) return true; await new Promise(ok => setTimeout(ok, 250)); }
    return false;
}
async function gettone(email) {
    const r = await fetchVero('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=finta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email, password: PW, returnSecureToken: true }) });
    return (await r.json()).idToken;
}
// una porta dell'area, con l'accesso di `email` ('' = senza accesso)
async function chiama(porta, email, corpo) {
    const r = await fetchVero(SERVIZIO + porta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign(email ? { idToken: await gettone(email) } : {}, corpo)) });
    return Object.assign({ http: r.status }, await r.json().catch(() => ({})));
}
// il modulo aperto del sito, come lo manderebbe un programma (senza passare dalla pagina)
async function daFuori(corpo, ip) {
    const r = await fetchVero(SERVIZIO + 'iscrizione-nuova', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(corpo) });
    return Object.assign({ http: r.status }, await r.json().catch(() => ({})));
}
const richieste = async () => (await admin.firestore().collection('radarBandi').get()).docs.map(d => Object.assign({ id: d.id }, d.data()));
const scheda = async email => (await admin.firestore().collection('utenti').doc(email).get()).data() || {};
// i collegamenti delle mail portano al sito vero: qui si aprono sulla copia locale
const inLocale = u => String(u).replace(/&amp;/g, '&').replace(SITO_VERO, LOCALE);
const aChi = m => [].concat(m.to || []).join(', ').toLowerCase();

// ---------- il browser ----------
const involucro = (nome, corpo) => `export * from 'https://www.gstatic.com/firebasejs/11.6.1/${nome}?vero';\n${corpo}`;
const versoIlServizio = [];   // le porte del servizio VERO chiamate dalle pagine pubbliche
async function contesto(browser) {
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 }, locale: 'it-IT', deviceScaleFactor: SCATTI ? 2 : 1 });
    await ctx.route('**/*', r => {
        const u = r.request().url();
        if (u.includes('firebase-config.js')) return r.fulfill({ contentType: 'application/javascript', body: `window.RV_FIREBASE_CONFIG = { apiKey: 'finta', authDomain: '${PROGETTO}.firebaseapp.com', projectId: '${PROGETTO}' }; window.RV_EMAIL_SERVICE_URL = '${SERVIZIO}invia-email';` });
        const m = /gstatic\.com\/firebasejs\/11\.6\.1\/(firebase-[a-z]+\.js)(\?vero)?$/.exec(u);
        if (m) {
            const vero = () => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(FB, m[1]), 'utf8') });
            if (m[2] || m[1] === 'firebase-app.js') return vero();
            if (m[1] === 'firebase-auth.js') return r.fulfill({ contentType: 'application/javascript', body: involucro(m[1], `import { getAuth as g, connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js?vero';\nconst fatti = new WeakSet();\nexport function getAuth(app) { const a = g(app); if (!fatti.has(a)) { fatti.add(a); connectAuthEmulator(a, 'http://127.0.0.1:9099', { disableWarnings: true }); } return a; }`) });
            if (m[1] === 'firebase-firestore.js') return r.fulfill({ contentType: 'application/javascript', body: involucro(m[1], `import { getFirestore as g, connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js?vero';\nconst fatti = new WeakSet();\nexport function getFirestore(app) { const d = g(app); if (!fatti.has(d)) { fatti.add(d); connectFirestoreEmulator(d, '127.0.0.1', 8189); } return d; }`) });
            return vero();
        }
        // le pagine pubbliche chiamano il servizio vero: la chiamata arriva a quello di prova, identica
        if (u.startsWith(SERVIZIO_VERO)) {
            const porta = u.slice(SERVIZIO_VERO.length).split('?')[0], q = r.request();
            versoIlServizio.push({ porta: porta, tipo: q.headers()['content-type'] || '' });
            return fetchVero(SERVIZIO + porta, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.10' }, body: q.postData() || '{}' })
                .then(async risp => r.fulfill({ status: risp.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: await risp.text() }));
        }
        if (u.startsWith('https://challenges.cloudflare.com/turnstile/v0/api.js')) return r.fulfill({ contentType: 'application/javascript', body: CASELLA_FINTA });
        if (!/^http:\/\/127\.0\.0\.1:(8765|8791|9099|8189)\//.test(u)) return r.abort();
        return r.continue();
    });
    return ctx;
}
async function entra(p, email) {
    await p.goto(BASE);
    await p.waitForSelector('#login-email', { state: 'visible', timeout: 20000 });
    await p.fill('#login-email', email); await p.fill('#login-password', PW);
    await p.click('#form-login button[type="submit"]');
    await p.waitForSelector('#nav-principale .nav-voce', { timeout: 25000 });
    await p.waitForTimeout(700);
    if (await p.$('#m-ok')) { await p.click('#m-ok'); await p.waitForTimeout(200); }
}
const menu = p => p.$$eval('#nav-principale .nav-voce', bs => bs.map(b => b.dataset.vista));
async function apriRadar(p) {
    await p.click('#nav-principale button[data-vista="radar"]');
    await p.waitForSelector('#rd-corpo', { timeout: 15000 });
    await p.waitForFunction(() => !/Carico|Aggiorno/.test((document.querySelector('#rd-aggiorna') || {}).textContent || ''), null, { timeout: 15000 });
    await p.waitForTimeout(400);
}
// quello che farebbe qualcuno dalla console del browser: leggere o scrivere il database da se'
const diretto = (p, cosa, arg) => p.evaluate(async ([cosa, arg]) => {
    const A = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js');
    const F = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js');
    const db = F.getFirestore(A.getApp());
    try {
        if (cosa === 'leggi-richieste') { const s = await F.getDocs(F.collection(db, 'radarBandi')); return 'letto: ' + s.size + ' richieste'; }
        if (cosa === 'leggi-una') { const s = await F.getDocFromServer(F.doc(db, 'radarBandi', arg)); return 'letto' + (s.exists() ? '' : ' (vuoto)'); }
        if (cosa === 'cambia-stato') { await F.updateDoc(F.doc(db, 'radarBandi', arg), { stato: 'evasa' }); return 'scritto'; }
        if (cosa === 'abilita') { await F.updateDoc(F.doc(db, 'utenti', arg), { radar: true }); return 'scritto'; }
        if (cosa === 'leggi-utenti') { const s = await F.getDocs(F.collection(db, 'utenti')); return 'letto: ' + s.size + ' utenti'; }
        if (cosa === 'leggi-scheda') { const s = await F.getDocFromServer(F.doc(db, 'utenti', arg)); return 'letto' + (s.exists() ? '' : ' (vuoto)'); }
        if (cosa === 'leggi-archivio') { const s = await F.getDocFromServer(F.doc(db, 'archivio', arg)); return 'letto' + (s.exists() ? '' : ' (vuoto)'); }
        if (cosa === 'leggi-esterni') { const s = await F.getDocs(F.collection(db, 'radarEsterni')); return 'letto: ' + s.size + ' esterni'; }
        if (cosa === 'leggi-esterno') { const s = await F.getDocFromServer(F.doc(db, 'radarEsterni', arg)); return 'letto' + (s.exists() ? '' : ' (vuoto)'); }
        if (cosa === 'scrivi-esterno') { await F.setDoc(F.doc(db, 'radarEsterni', arg), { attivo: true, nome: 'Da solo' }, { merge: true }); return 'scritto'; }
        if (cosa === 'crea-utente') { await F.setDoc(F.doc(db, 'utenti', arg), { attivo: true, ruolo: 'admin', nome: 'Da solo', radar: true }); return 'scritto'; }
        if (cosa === 'scrivi-archivio') { await F.setDoc(F.doc(db, 'archivio', arg), { json: '[]', da: 'esterno' }); return 'scritto'; }
        if (cosa === 'leggi-diari') { const s = await F.getDocs(F.collection(db, 'radarDiari')); return 'letto: ' + s.size + ' diari'; }
        if (cosa === 'leggi-diario') { const s = await F.getDocFromServer(F.doc(db, 'radarDiari', arg)); return 'letto' + (s.exists() ? '' : ' (vuoto)'); }
        if (cosa === 'scrivi-diario') { await F.setDoc(F.doc(db, 'radarDiari', arg), { giro: 99 }, { merge: true }); return 'scritto'; }
        return '?';
    } catch (e) { return String(e.code || e.message); }
}, [cosa, arg]);

// il questionario come lo compila una persona
const RISPOSTE = {
    azienda: 'Officine Bianchi Srl', nome: 'Lucia', cognome: 'Bianchi', telefono: '333 1234567',
    note: 'Nuova linea di tornitura a controllo numerico, con fotovoltaico sul tetto del capannone.'
};
async function compila(p) {
    await p.locator('label.radar-scelta', { hasText: 'Macchinari, impianti' }).click();
    await p.locator('label.radar-scelta', { hasText: 'Energia, fotovoltaico' }).click();
    await p.selectOption('#importo', '200-500');
    await p.selectOption('#tempi', '3-6');
    await p.selectOption('#regione', 'veneto');
    await p.fill('#note', RISPOSTE.note);
    await p.selectOption('#dimensione', 'piccola');
    await p.fill('#settore', 'Meccanica di precisione');
    // i dati dell'impresa
    await p.fill('#piva', 'IT 12345678903');
    await p.selectOption('#ricavi', '2000-10000');
    await p.selectOption('#polizza', 'si');
    await p.locator('label.radar-scelta', { hasText: 'ISO 9001' }).click();
    await p.locator('label.radar-scelta', { hasText: 'ISO 14001' }).click();
    await p.fill('#certificazioniAltre', 'IATF 16949');
    await p.selectOption('#forma', 'capitali');
    await p.selectOption('#anni', 'oltre-5');
    await p.fill('#ateco', '25.62.00');
    await p.selectOption('#deminimis', 'fino-100');
    await p.selectOption('#durc', 'regolare');
    await p.locator('label.radar-scelta', { hasText: 'Impresa artigiana' }).click();
    await p.fill('#nome', RISPOSTE.nome); await p.fill('#cognome', RISPOSTE.cognome);
    await p.fill('#azienda', RISPOSTE.azienda); await p.fill('#ruolo', 'Titolare');
    await p.fill('#email', CLIENTE); await p.fill('#telefono', RISPOSTE.telefono);
    await p.locator('label.radar-scelta', { hasText: 'Per telefono' }).click();
    await p.check('#privacy'); await p.check('#newsletter');
}

(async () => {
    const [srvSito, srvServizio] = [await sito(), await avvia(8791)];
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
    await regole(REGOLE);
    await semina();
    const db = admin.firestore();
    // CHROMIUM=/percorso/di/chromium per usare un browser gia' installato invece di quello scaricato da Playwright
    const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
    const errori = [];
    const pagina = async ctx => { const p = await ctx.newPage(); p.on('pageerror', e => errori.push(e.message)); return p; };
    const DESTINATARI = RICHIESTE.destinatari();
    const SMISTA = process.env.RADAR_SMISTA;
    // i messaggi a scomparsa dell'area: aspettarne uno che contiene `pezzo`, e toglierli di mezzo
    const messaggio = (p, pezzo) => p.waitForFunction(x => Array.from(document.querySelectorAll('#toast-area .toast')).map(t => t.textContent).find(t => t.includes(x)), pezzo, { timeout: 15000 }).then(h => h.jsonValue(), () => '');
    const viaGliAvvisi = p => p.evaluate(() => document.querySelectorAll('#toast-area .toast').forEach(t => t.remove()));
    const rigaRichiesta = '#rd-tab tbody tr.rd-riga';

    console.log('\n== 1. L\'amministratore prepara la newsletter e se ne manda una prova ==');
    const ctxAdmin = await contesto(browser);
    const pa = await pagina(ctxAdmin);
    await entra(pa, 'admin@studio.it');
    verifica('nel menu dell\'amministratore c\'è la voce Radar Bandi', (await menu(pa)).includes('radar'), await menu(pa));
    await apriRadar(pa);
    verifica('la sezione si apre e dice che non ci sono ancora richieste', /Nessuna richiesta, per ora/.test(await pa.textContent('#rd-corpo')), await pa.textContent('#rd-corpo'));
    await pa.click('#rd-newsletter');
    await pa.waitForSelector('#rd-nl-prepara', { timeout: 10000 });
    verifica('da lì si arriva alla scheda "Radar Bandi" delle Newsletter', (await pa.textContent('.nl-schede .tab-btn.attivo')).trim() === 'Radar Bandi');
    await pa.click('#rd-nl-prepara');
    await pa.waitForSelector('#nl-prova', { timeout: 10000 });
    await pa.waitForTimeout(500);
    posta.length = 0;
    await pa.click('#nl-prova');
    const arrivata = await finche(() => posta.some(m => /^\[PROVA\]/.test(String(m.subject))), 20000);
    const prova = posta.find(m => /^\[PROVA\]/.test(String(m.subject))) || {};
    verifica('la prova della newsletter parte, verso l\'indirizzo di chi la manda', arrivata && aChi(prova) === 'admin@studio.it', arrivata ? [prova.subject, prova.to] : await pa.textContent('.modale').catch(() => ''));
    verifica('...con l\'oggetto del Radar Bandi', /I bandi li monitoriamo noi/.test(String(prova.subject)), prova.subject);
    const cercaLink = /href="([^"]*bandi\/radar\/\?origine=newsletter[^"]*)"/.exec(String(prova.html || ''));
    const linkRadar = cercaLink ? inLocale(cercaLink[1]) : '';
    verifica('...e dentro c\'è il pulsante che porta al questionario', linkRadar === LOCALE + '/bandi/radar/?origine=newsletter', cercaLink ? cercaLink[1] : String(prova.html || '').slice(0, 300));
    verifica('...con le tre parti: perché, come funziona, che cosa serve', /monitor/i.test(String(prova.html)) && /Racconta il tuo investimento/.test(String(prova.html)), String(prova.text || '').slice(0, 400));
    const inArchivio = await finche(async () => (await db.collection('archivio').get()).docs.some(d => /"modello":"radar-bandi"/.test(String(d.data().json || ''))), 15000);
    verifica('la bozza della newsletter è salvata in archivio', inArchivio);

    console.log('\n== 2. Il cliente apre il collegamento della mail e compila il questionario ==');
    const ctxCliente = await contesto(browser);
    const pc = await pagina(ctxCliente);
    await pc.goto(linkRadar || LOCALE + '/bandi/radar/?origine=newsletter');
    await pc.waitForSelector('#radarForm', { timeout: 15000 });
    posta.length = 0;
    // le descrizioni dei campi e il riquadro della newsletter, come li vede chi arriva
    const descritti = await pc.evaluate(() => {
        const modulo = document.getElementById('radarForm');
        const campi = [...modulo.querySelectorAll('input[id], select[id], textarea[id]')].filter(c => !['sito', 'privacy', 'nome', 'cognome'].includes(c.id));
        const muti = campi.filter(c => {
            const a = (c.getAttribute('aria-describedby') || '').split(/\s+/).map(i => document.getElementById(i)).find(e => e && /Aiuto$/.test(e.id));
            return !a || a.textContent.trim().length < 20 || !a.getClientRects().length;
        }).map(c => c.id);
        return { quanti: campi.length, muti: muti, blocchi: modulo.querySelectorAll('.radar-blocco-intro').length };
    });
    verifica('ogni campo del questionario ha sotto la sua descrizione, in vista', descritti.quanti >= 18 && descritti.muti.length === 0 && descritti.blocchi === 4, descritti);
    const nlPrima = await pc.evaluate(() => ({
        spuntata: document.getElementById('newsletter').checked, obbligatoria: document.getElementById('newsletter').required,
        avviso: !document.getElementById('newsletterConferma').hidden,
        testo: document.querySelector('label[for="newsletter"]').textContent.replace(/\s+/g, ' ').trim()
    }));
    verifica('la newsletter dei bandi è un consenso a parte: non spuntato, facoltativo, con il suo testo', nlPrima.spuntata === false && nlPrima.obbligatoria === false && nlPrima.avviso === false
        && nlPrima.testo === 'Voglio ricevere via email gli aggiornamenti sui nuovi bandi e acconsento al trattamento dei miei dati come descritto nella privacy policy.', nlPrima);
    await compila(pc);
    verifica('spuntato il consenso, il riquadro dice che arriva la mail di conferma', await pc.isVisible('#newsletterConferma') && /confermare/.test(await pc.textContent('#newsletterConferma')));
    // la pagina ferma da se' quello che il servizio respingerebbe
    await pc.selectOption('#ricavi', ''); await pc.selectOption('#polizza', ''); await pc.fill('#piva', '12345678901');
    await pc.click('#radarInvia');
    await pc.waitForTimeout(400);
    const fermi = await pc.evaluate(() => ['ricavi', 'polizza', 'piva'].map(id => document.getElementById(id + 'Errore').textContent.trim()));
    verifica('senza ricavi e polizza, o con una partita IVA sbagliata, la pagina non invia e dice dove', fermi.every(Boolean) && versoIlServizio.length === 0, fermi);
    await pc.selectOption('#polizza', 'no');
    verifica('chi non ha la polizza catastrofale legge l\'avviso', await pc.isVisible('#polizzaNota'));
    await pc.locator('label.radar-scelta', { hasText: 'Nessuna' }).click();
    const dopoNessuna = await pc.$$eval('input[name="certificazioni"]:checked', n => n.map(x => x.value));
    await pc.locator('label.radar-scelta', { hasText: 'ISO 9001' }).click();
    await pc.locator('label.radar-scelta', { hasText: 'ISO 14001' }).click();
    const dopoIso = await pc.$$eval('input[name="certificazioni"]:checked', n => n.map(x => x.value));
    verifica('"Nessuna" toglie le altre certificazioni, e viceversa', dopoNessuna.join() === 'nessuna' && dopoIso.join() === 'iso-9001,iso-14001', [dopoNessuna, dopoIso]);
    await pc.selectOption('#ricavi', '2000-10000'); await pc.selectOption('#polizza', 'si'); await pc.fill('#piva', 'IT 12345678903');
    await pc.waitForTimeout(3300);   // il servizio scarta i moduli spediti in meno di tre secondi
    await pc.click('#radarInvia');
    const grazie = await pc.waitForSelector('#radarAttivo:not([hidden])', { timeout: 20000 }).then(() => true, () => false);
    verifica('il questionario parte e la pagina ringrazia', grazie, grazie ? '' : await pc.textContent('#radarErrore').catch(() => ''));
    verifica('...chiamando la porta giusta del servizio, senza richiesta preliminare', versoIlServizio.length === 1 && versoIlServizio[0].porta === 'iscrizione-nuova' && /^text\/plain/.test(versoIlServizio[0].tipo), versoIlServizio);
    verifica('...e il servizio ha controllato la casella "non sono un robot"', chiesteACloudflare.length === 1 && chiesteACloudflare[0].gettone === GETTONE, chiesteACloudflare);
    let tutte = await richieste();
    const r0 = tutte[0] || {};
    verifica('la richiesta è in archivio, una sola, nello stato "nuova"', tutte.length === 1 && r0.stato === 'nuova' && Array.isArray(r0.storia) && r0.storia.length === 1, tutte.map(x => x.stato));
    verifica('...con le risposte del questionario', JSON.stringify(r0.ambiti) === '["macchinari","energia"]' && r0.importo === '200-500' && r0.tempi === '3-6' && r0.regione === 'veneto' && r0.dimensione === 'piccola' && r0.note === RISPOSTE.note,
        { ambiti: r0.ambiti, importo: r0.importo, tempi: r0.tempi, regione: r0.regione, dimensione: r0.dimensione, note: r0.note });
    verifica('...con i dati dell\'impresa: addetti, ricavi, polizza, partita IVA, certificazioni', r0.ricavi === '2000-10000' && r0.polizza === 'si' && r0.piva === '12345678903'
        && JSON.stringify(r0.certificazioni) === '["iso-9001","iso-14001"]' && r0.certificazioniAltre === 'IATF 16949' && r0.forma === 'capitali' && r0.anni === 'oltre-5'
        && r0.ateco === '25.62.00' && r0.deminimis === 'fino-100' && r0.durc === 'regolare' && JSON.stringify(r0.profilo) === '["artigiana"]',
        { ricavi: r0.ricavi, polizza: r0.polizza, piva: r0.piva, certificazioni: r0.certificazioni, altre: r0.certificazioniAltre, forma: r0.forma, anni: r0.anni, ateco: r0.ateco, deminimis: r0.deminimis, durc: r0.durc, profilo: r0.profilo });
    verifica('...con i recapiti e la preferenza di contatto', r0.email === CLIENTE && r0.telefono === RISPOSTE.telefono && r0.contatto === 'telefono' && r0.azienda === RISPOSTE.azienda && r0.nome === 'Lucia' && r0.cognome === 'Bianchi',
        { email: r0.email, telefono: r0.telefono, contatto: r0.contatto, azienda: r0.azienda });
    verifica('...con il consenso e la provenienza "newsletter"', r0.privacy === true && r0.consenso && r0.consenso.quando > 0 && r0.origine === 'newsletter', { privacy: r0.privacy, consenso: r0.consenso, origine: r0.origine });
    verifica('...e, a parte, il consenso alla newsletter dei bandi: quando e su quale testo', r0.newsletter === true && !!r0.consensoNewsletter && r0.consensoNewsletter.versione === 'bandi-newsletter-1'
        && r0.consensoNewsletter.quando === r0.quando && r0.consensoNewsletter.versione !== r0.consenso.versione, { newsletter: r0.newsletter, consensoNewsletter: r0.consensoNewsletter });

    console.log('\n== 3. Le mail ==');
    const interna = posta.find(m => /^Radar Bandi - /.test(String(m.subject))) || {};
    const ricevuta = posta.find(m => /^Radar Bandi: da ora/.test(String(m.subject))) || {};
    const conferma = posta.find(m => /^Conferma l'iscrizione/.test(String(m.subject))) || {};
    verifica('partono tre mail: avviso, ricevuta, conferma della newsletter', posta.length === 3 && !!interna.subject && !!ricevuta.subject && !!conferma.subject, posta.map(m => m.subject));
    verifica('l\'avviso va SOLO a chi smista le richieste, non agli altri referenti dei bandi', DESTINATARI.length === 2 && aChi(interna) === SMISTA && !interna.cc && !interna.bcc && !DESTINATARI.some(d => aChi(interna).includes(d)), aChi(interna));
    verifica('...e glielo dice: è arrivata solo a lui, e decide lui se riservarla o condividerla', /arrivata solo a te/.test(String(interna.html)) && /riservarla a te oppure condividerla/.test(String(interna.html)), String(interna.text || '').slice(0, 300));
    verifica('...con "Rispondi" che scrive al cliente', String(interna.replyTo || '').toLowerCase() === CLIENTE, interna.replyTo);
    verifica('...e dentro azienda, descrizione e recapiti', [RISPOSTE.azienda, 'tornitura a controllo numerico', CLIENTE, RISPOSTE.telefono, 'Macchinari'].every(x => String(interna.html).includes(x)), String(interna.text || '').slice(0, 500));
    verifica('...e i dati dell\'impresa: ricavi, polizza, partita IVA, certificazioni', ['Da 2 a 10 milioni', 'Sì, già stipulata', '12345678903', 'ISO 9001 (qualità)', 'ISO 14001 (ambiente)', 'IATF 16949', 'Da 10 a 49 (piccola impresa)', 'Impresa artigiana', 'In regola'].every(x => String(interna.html).includes(x)), String(interna.text || '').slice(0, 900));
    verifica('la ricevuta va al cliente', aChi(ricevuta) === CLIENTE && /Lucia/.test(String(ricevuta.html)), [ricevuta.to]);
    verifica('...e chi risponde scrive a chi smista, non ancora agli altri', String(ricevuta.replyTo || '').toLowerCase() === SMISTA, ricevuta.replyTo);
    verifica('in archivio risulta: da smistare, avvisato uno solo, ricevuta partita, newsletter richiesta', (await richieste())[0].daSmistare === true && (await richieste())[0].altriAvvisati === false && (await richieste())[0].avvisati === 1
        && (await richieste())[0].confermato === true && (await richieste())[0].newsletterEsito === 'richiesta', (await richieste())[0]);
    const linkConferma = /href="([^"]*\/bandi\/newsletter\/\?[^"]+)"/.exec(String(conferma.html || ''));
    verifica('la conferma della newsletter va al cliente, con il suo pulsante', aChi(conferma) === CLIENTE && !!linkConferma, [conferma.to, String(conferma.html || '').slice(0, 200)]);
    if (linkConferma) {
        await pc.goto(inLocale(linkConferma[1]));
        const confermata = await pc.waitForFunction(() => /Iscrizione confermata/.test((document.getElementById('titolo') || {}).textContent || ''), null, { timeout: 15000 }).then(() => true, () => false);
        const iscritti = (await db.collection('bandiNewsletter').get()).docs.map(d => d.data());
        verifica('il cliente conferma dal collegamento: iscrizione attiva', confermata && iscritti.length === 1 && iscritti[0].stato === 'attiva' && iscritti[0].email === CLIENTE, [await pc.textContent('#titolo').catch(() => ''), iscritti.map(x => x.stato)]);
        verifica('...e sulla scheda dell\'iscritto c\'è il consenso, con la stessa versione del testo e la provenienza', iscritti.length === 1 && iscritti[0].privacy === true
            && (iscritti[0].consenso || {}).versione === 'bandi-newsletter-1' && iscritti[0].origine === 'radar', iscritti.map(x => [x.consenso, x.origine]));
    }
    await ctxCliente.close();

    console.log('\n== 4. L\'amministratore lavora la richiesta e la smista ==');
    await pa.goto(BASE);
    await pa.waitForSelector('#nav-principale .nav-voce', { timeout: 25000 });
    await pa.waitForTimeout(700);
    await apriRadar(pa);
    await pa.waitForSelector('#rd-tab tbody tr.rd-riga', { timeout: 15000 });
    const righe = await pa.$$eval('#rd-tab tbody tr.rd-riga', n => n.map(x => x.innerText));
    verifica('in elenco c\'è la richiesta, con l\'azienda e la provenienza', righe.length === 1 && righe[0].includes(RISPOSTE.azienda) && /dalla newsletter/.test(righe[0]), righe);
    const conti = await pa.$$eval('.rd-kpi .kpi .valore', n => n.map(x => x.textContent.trim()));
    verifica('i conti: una nuova', conti.join(',') === '1,0,0,0', conti);
    const avvisoSmista = ((await pa.textContent('#rd-smista-avviso').catch(() => '')) || '').replace(/\s+/g, ' ');
    verifica('è segnata "Da smistare", con "Riserva a me" e "Condividi" sulla riga', await pa.locator(rigaRichiesta + ' .rd-da-smistare').count() === 1
        && (await pa.$$eval(rigaRichiesta + ' [data-riserva-radar]', b => b.map(x => x.textContent.trim()).join('|'))) === 'Riserva a me|Condividi', await pa.textContent(rigaRichiesta));
    verifica('...e in alto l\'avviso: una richiesta da smistare, che per ora vede solo lui, e a chi partirà la mail se la condivide', /1 richiesta da smistare/.test(avvisoSmista) && /la vedi solo tu/.test(avvisoSmista)
        && DESTINATARI.every(d => avvisoSmista.includes(d)) && /Da smistare \(1\)/.test(await pa.textContent('.rd-schede')), avvisoSmista);
    await scatto(pa, 'da-smistare-elenco');
    await pa.click('#rd-tab tbody tr.rd-riga');
    await pa.waitForSelector('.rd-scheda', { timeout: 10000 });
    const testoScheda = await pa.textContent('.rd-scheda');
    verifica('nella scheda la scelta viene prima di tutto: "Chi la vede" è in cima, con i due pulsanti', await pa.evaluate(() => document.querySelector('.rd-scheda section').id === 'rd-chi-la-vede')
        && (await pa.$$eval('#rd-chi-la-vede [data-riserva-radar]', b => b.map(x => x.textContent.trim()).join('|'))) === 'Riserva a me|Condividi' && await pa.locator('.rd-testa .rd-da-smistare').count() === 1, await pa.textContent('#rd-chi-la-vede').catch(() => ''));
    await scatto(pa, 'da-smistare-scheda');
    verifica('la scheda dice che ha chiesto la newsletter, e quando ha dato il consenso', /Newsletter dei bandi\s*Sì, consenso del \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/.test(testoScheda), (/Newsletter dei bandi.{0,80}/.exec(testoScheda) || [''])[0]);
    verifica('la scheda mostra i dati dell\'impresa', ['Da 10 a 49 (piccola impresa)', 'Da 2 a 10 milioni', 'Sì, già stipulata', '12345678903', 'ISO 9001 (qualità), ISO 14001 (ambiente), IATF 16949', 'Impresa artigiana', 'Società di capitali', '25.62.00', 'In regola'].every(x => testoScheda.includes(x)), testoScheda.slice(0, 1200));
    verifica('la scheda mostra risposte, descrizione e recapiti', [RISPOSTE.azienda, 'Macchinari, impianti', 'Da 200.000 a 500.000', 'tornitura a controllo numerico', CLIENTE, RISPOSTE.telefono, 'Per telefono'].every(x => testoScheda.includes(x)), testoScheda.slice(0, 700));
    await pa.click('.rd-passo[data-stato="presa-in-carico"]');
    await pa.waitForFunction(() => { const a = document.querySelector('.rd-passo.attivo'); return a && a.dataset.stato === 'presa-in-carico'; }, null, { timeout: 10000 });
    tutte = await richieste();
    verifica('"Presa in carico": lo stato cambia in archivio, con chi l\'ha fatto', tutte[0].stato === 'presa-in-carico' && tutte[0].storia.length === 2 && /admin@studio\.it/.test(JSON.stringify(tutte[0].storia[1])), tutte[0].storia);
    await pa.fill('#rd-nota', 'Sentita al telefono: aspettiamo il bando regionale sull\'efficienza energetica.');
    await pa.click('#rd-salva-nota');
    verifica('la nota interna si salva in archivio', await finche(async () => /efficienza energetica/.test((await richieste())[0].notaInterna || ''), 10000), (await richieste())[0].notaInterna);
    await pa.click('#rd-chiudi');
    await pa.click('#rd-accessi');
    await pa.waitForSelector('.rd-ab', { timeout: 10000 });
    const elencabili = await pa.$$eval('.rd-ab', n => n.map(x => x.value));
    verifica('in "Gestisci accessi" ci sono i colleghi da abilitare', elencabili.includes('anna@studio.it') && elencabili.includes('elena@studio.it') && !elencabili.includes('admin@studio.it'), elencabili);
    await pa.check('.rd-ab[value="anna@studio.it"]');
    await pa.click('#rda-si');
    verifica('abilitata una collega: il contrassegno è sulla sua scheda, scritto dal browser con le regole vere', await finche(async () => (await scheda('anna@studio.it')).radar === true, 10000), await scheda('anna@studio.it'));
    verifica('...e solo sulla sua', (await scheda('elena@studio.it')).radar !== true);
    verifica('nemmeno l\'amministratore legge le richieste dal database: passano dal servizio', await diretto(pa, 'leggi-richieste') === 'permission-denied', await diretto(pa, 'leggi-richieste'));

    // finche' l'amministratore non decide, la richiesta la vede solo lui: nemmeno la collega appena abilitata
    const idRichiesta = (await richieste())[0].id;
    let r = await chiama('radar-bandi', 'anna@studio.it', { azione: 'elenco' });
    verifica('finché non decide, alla collega abilitata il servizio non la dà: né la richiesta, né i conti', r.http === 200 && r.richieste.length === 0 && r.puoRiservare === false && Object.values(r.conti).every(n => n === 0)
        && !JSON.stringify(r).includes('Bianchi'), { http: r.http, conti: r.conti, n: (r.richieste || []).length });
    r = await chiama('radar-bandi', 'anna@studio.it', { azione: 'aggiorna', id: idRichiesta, stato: 'evasa' });
    const condivideAnna = await chiama('radar-bandi', 'anna@studio.it', { azione: 'riserva', id: idRichiesta, riservata: false });
    verifica('...e non gliela fa cambiare né condividere', r.http === 404 && condivideAnna.http === 403 && (await richieste())[0].stato === 'presa-in-carico' && (await richieste())[0].daSmistare === true, [r.http, condivideAnna.http]);
    verifica('...e agli altri referenti non è arrivato ancora niente', !posta.some(m => DESTINATARI.some(d => aChi(m).includes(d))), posta.map(aChi));

    // la condivide: prima la conferma, poi la mail della richiesta parte anche agli altri referenti
    posta.length = 0;
    await pa.keyboard.press('Escape');
    await apriRadar(pa);
    await viaGliAvvisi(pa);
    await pa.waitForSelector(rigaRichiesta + ' .rd-b-condividi', { timeout: 15000 });
    await pa.click(rigaRichiesta + ' .rd-b-condividi');
    await pa.waitForSelector('#rd-cond-si', { timeout: 10000 });
    const domanda = (await pa.textContent('.modale-corpo')).replace(/\s+/g, ' ');
    verifica('"Condividi" chiede conferma: chi la vedrà, e a chi parte adesso la mail della richiesta', /Condividere la richiesta\?/.test(domanda) && domanda.includes(RISPOSTE.azienda) && /utenti abilitati e collaboratori esterni/.test(domanda)
        && /parte adesso anche a/.test(domanda) && DESTINATARI.every(d => domanda.includes(d)), domanda);
    verifica('...e finché non si conferma non cambia niente', (await richieste())[0].daSmistare === true && posta.length === 0);
    await scatto(pa, 'condividi-conferma');
    await pa.click('#rd-cond-si');
    let detto = await messaggio(pa, 'condivisa');
    verifica('confermato: lo dice un messaggio, con la mail partita agli altri referenti', /condivisa\. La mail della richiesta è partita anche agli altri referenti/.test(detto), detto);
    tutte = await richieste();
    verifica('in archivio non è più da smistare, non è riservata, e resta scritto chi ha deciso e quando', tutte[0].daSmistare === false && tutte[0].riservata === '' && tutte[0].smistataDa === 'admin@studio.it' && tutte[0].smistata > 0
        && tutte[0].altriAvvisati === true && tutte[0].inoltrata > 0 && tutte[0].avvisati === 3 && tutte[0].stato === 'presa-in-carico', { daSmistare: tutte[0].daSmistare, riservata: tutte[0].riservata, smistataDa: tutte[0].smistataDa, altriAvvisati: tutte[0].altriAvvisati, avvisati: tutte[0].avvisati });
    const inoltro = posta[0] || { html: '', subject: '' };
    verifica('la mail della richiesta parte adesso agli altri referenti, con "Rispondi" verso il cliente', posta.length === 1 && aChi(inoltro) === DESTINATARI.join(', ') && String(inoltro.replyTo || '').toLowerCase() === CLIENTE
        && /^Radar Bandi - /.test(String(inoltro.subject)), posta.map(m => [aChi(m), m.subject]));
    verifica('...con tutta la richiesta, e la riga che dice che è stata condivisa', [RISPOSTE.azienda, 'tornitura a controllo numerico', CLIENTE, RISPOSTE.telefono].every(x => String(inoltro.html).includes(x))
        && /condivisa con chi segue il Radar Bandi/.test(String(inoltro.html)) && !/arrivata solo a te/.test(String(inoltro.html)), String(inoltro.text || '').slice(0, 300));
    await pa.waitForFunction(s => document.querySelector(s) && !document.querySelector(s + ' .rd-da-smistare') && !document.querySelector('#rd-cond-si'), rigaRichiesta, { timeout: 10000 }).catch(() => { });
    verifica('nell\'elenco: via il cartellino e l\'avviso, resta "Riserva a me", e "Da smistare (0)"', await pa.locator(rigaRichiesta + ' .rd-da-smistare').count() === 0 && await pa.locator('#rd-smista-avviso').count() === 0
        && (await pa.$$eval(rigaRichiesta + ' [data-riserva-radar]', b => b.map(x => x.textContent.trim()).join('|'))) === 'Riserva a me' && /Da smistare \(0\)/.test(await pa.textContent('.rd-schede')), await pa.textContent('.rd-schede'));

    console.log('\n== 5. La collega abilitata, e chi non lo è ==');
    const ctxAnna = await contesto(browser);
    const pn = await pagina(ctxAnna);
    await entra(pn, 'anna@studio.it');
    verifica('la collega abilitata vede Radar Bandi nel menu', (await menu(pn)).includes('radar'), await menu(pn));
    await apriRadar(pn);
    await pn.waitForSelector('#rd-tab tbody tr.rd-riga', { timeout: 15000 });
    verifica('...vede la richiesta, già "presa in carico"', /Officine Bianchi/.test(await pn.textContent('#rd-tab')) && (await pn.$$eval('.rd-kpi .kpi .valore', n => n.map(x => x.textContent.trim()))).join(',') === '0,1,0,0');
    verifica('...senza "Gestisci accessi"', await pn.locator('#rd-accessi').count() === 0 && await pn.locator('#rd-esterni').count() === 0);
    const comeArrivanoAnna = (await pn.textContent('#rd-come-arrivano')).replace(/\s+/g, ' ');
    verifica('...senza niente da smistare (né pulsanti, né filtro), e legge chi decide: le nuove arrivano prima a lui', await pn.locator('[data-riserva-radar]').count() === 0 && await pn.locator('.rd-tab-smistare').count() === 0
        && await pn.locator('#rd-smista-avviso').count() === 0 && comeArrivanoAnna.includes('arriva prima a ' + SMISTA) && /qui compaiono quelle condivise/.test(comeArrivanoAnna), comeArrivanoAnna);
    await pn.click('#rd-tab tbody tr.rd-riga');
    await pn.waitForSelector('.rd-scheda', { timeout: 10000 });
    verifica('...legge la nota interna lasciata dall\'amministratore', /efficienza energetica/.test(await pn.inputValue('#rd-nota')));
    verifica('...e non ha il pulsante "Elimina"', await pn.locator('#rd-elimina').count() === 0);
    await pn.click('.rd-passo[data-stato="in-monitoraggio"]');
    await pn.waitForFunction(() => { const a = document.querySelector('.rd-passo.attivo'); return a && a.dataset.stato === 'in-monitoraggio'; }, null, { timeout: 10000 });
    tutte = await richieste();
    verifica('"In monitoraggio": lo stato cambia, con il suo nome nella storia', tutte[0].stato === 'in-monitoraggio' && tutte[0].storia.length === 3 && /anna@studio\.it/.test(JSON.stringify(tutte[0].storia[2])) && /efficienza energetica/.test(tutte[0].notaInterna), tutte[0].storia);
    r = await chiama('radar-bandi', 'anna@studio.it', { azione: 'elimina', id: idRichiesta });
    verifica('...e anche chiamando il servizio da sé non elimina', r.http === 403 && (await richieste()).length === 1, r);
    verifica('...non legge le richieste dal database', await diretto(pn, 'leggi-una', idRichiesta) === 'permission-denied');
    verifica('...non le cambia dal database', await diretto(pn, 'cambia-stato', idRichiesta) === 'permission-denied' && (await richieste())[0].stato === 'in-monitoraggio');
    verifica('...e non abilita altri colleghi', await diretto(pn, 'abilita', 'elena@studio.it') === 'permission-denied' && (await scheda('elena@studio.it')).radar !== true);
    await ctxAnna.close();

    const ctxElena = await contesto(browser);
    const pe = await pagina(ctxElena);
    await entra(pe, 'elena@studio.it');
    verifica('chi non è abilitato non ha la voce nel menu', !(await menu(pe)).includes('radar'), await menu(pe));
    r = await chiama('radar-bandi', 'elena@studio.it', { azione: 'elenco' });
    verifica('...il servizio non gli dà l\'elenco', r.http === 403 && !r.richieste, r);
    r = await chiama('radar-bandi', 'elena@studio.it', { azione: 'aggiorna', id: idRichiesta, stato: 'evasa' });
    verifica('...né gli fa cambiare uno stato', r.http === 403 && (await richieste())[0].stato === 'in-monitoraggio', r);
    verifica('...non legge le richieste dal database', await diretto(pe, 'leggi-richieste') === 'permission-denied');
    verifica('...e non si abilita da sé', await diretto(pe, 'abilita', 'elena@studio.it') === 'permission-denied' && (await scheda('elena@studio.it')).radar !== true);
    await ctxElena.close();
    r = await chiama('radar-bandi', '', { azione: 'elenco' });
    verifica('senza accesso il servizio non risponde', (r.http === 401 || r.http === 403) && !r.richieste, r);

    console.log('\n== 6. Le richieste riservate e il confronto giornaliero con i bandi ==');
    const unBando = (id, titolo, regione, finalita, altro) => Object.assign({ id: id, titolo: titolo, ente: 'Ente di prova', regione: regione, tipologie: ['fondo-perduto'], finalita: finalita, importo: 'Fino a 100.000 €', aggiornata: '2026-12-01' }, altro || {});
    const BANDI_OGGI = [
        unBando('veneto-macchinari', 'Fondo macchinari del Veneto', 'Veneto', ['investimenti']),
        unBando('lazio-energia', 'Energia per le imprese del Lazio', 'Lazio', ['energia']),
        unBando('nazionale-chiuso', 'Bando ormai chiuso', 'Nazionale', ['investimenti', 'energia'], { chiusura: '2020-01-31' })
    ];
    const metaConfronto = db.collection('meta').doc('radarRiscontri');
    // il servizio fa il confronto una volta al giorno: per "il giorno dopo" la prova sposta indietro l'ultimo
    const ilGiornoDopo = () => metaConfronto.set({ giorno: '2000-01-01', quando: Date.now() - 86400000 }, { merge: true });
    const lavoroProgrammato = async intestazioni => { const x = await fetchVero(SERVIZIO + 'radar-riscontri', { headers: intestazioni || {} }); return Object.assign({ http: x.status }, await x.json().catch(() => ({}))); };
    const avviso = p => p.waitForFunction(() => Array.from(document.querySelectorAll('#toast-area .toast')).map(t => t.textContent).find(t => /onfronto/.test(t)), null, { timeout: 15000 }).then(h => h.jsonValue(), () => '');
    bandiDiProva = fileBandi(BANDI_OGGI);
    await pa.keyboard.press('Escape');
    await apriRadar(pa);
    await pa.waitForSelector(rigaRichiesta, { timeout: 15000 });
    verifica('l\'amministratore ha "Confronta adesso", "Riserva a me" sulla riga e i filtri "Da smistare (0)" e "Riservate a me (0)"',
        await pa.locator('#rd-confronta').count() === 1 && (await pa.textContent(rigaRichiesta + ' .rd-b-riserva')).trim() === 'Riserva a me' && /Da smistare \(0\)/.test(await pa.textContent('.rd-schede')) && /Riservate a me \(0\)/.test(await pa.textContent('.rd-schede')), await pa.textContent('.rd-schede'));
    posta.length = 0;
    await viaGliAvvisi(pa);
    await pa.click('#rd-confronta');
    detto = await avviso(pa);
    verifica('"Confronta adesso": un bando nuovo riconducibile, un avviso per email', /1 nuovo bando riconducibile, 1 avviso inviato/.test(detto), detto);
    verifica('...l\'avviso va ai referenti dei bandi', posta.length === 1 && aChi(posta[0]) === DESTINATARI.join(', '), posta.map(aChi));
    let mailBandi = posta[0] || { html: '', subject: '' };
    verifica('...con l\'impresa, il bando della sua regione e il collegamento alla scheda', mailBandi.html.includes(RISPOSTE.azienda) && mailBandi.html.includes('Fondo macchinari del Veneto') && mailBandi.html.includes(SITO_VERO + '/bandi/#veneto-macchinari')
        && /Perché: Investimenti produttivi/.test(mailBandi.html), mailBandi.subject);
    verifica('...senza il bando di un\'altra regione e senza quello chiuso', !mailBandi.html.includes('Lazio') && !mailBandi.html.includes('ormai chiuso'));
    tutte = await richieste();
    verifica('sulla richiesta restano il bando trovato e il fatto che è già stato segnalato', (tutte[0].riscontri || []).map(x => x.id).join() === 'veneto-macchinari' && (tutte[0].riscontriAvvisati || []).join() === 'veneto-macchinari'
        && tutte[0].stato === 'in-monitoraggio' && /efficienza energetica/.test(tutte[0].notaInterna), tutte[0].riscontri);
    verifica('...e l\'elenco lo mostra sulla riga', await pa.waitForFunction(s => /1 bando riconducibile/.test((document.querySelector(s + ' .rd-con-bandi') || {}).textContent || ''), rigaRichiesta, { timeout: 15000 }).then(() => true, () => false), await pa.textContent(rigaRichiesta));
    await viaGliAvvisi(pa);
    await pa.waitForFunction(() => { const b = document.getElementById('rd-confronta'); return b && !b.disabled; }, null, { timeout: 15000 });
    await pa.click('#rd-confronta');
    detto = await avviso(pa);
    verifica('subito dopo non si rifà: il servizio chiede di aspettare, e non parte un secondo avviso', /appena stato fatto/.test(detto) && posta.length === 1, detto);

    // l'amministratore la riserva a se'
    await pa.waitForFunction(() => { const b = document.getElementById('rd-confronta'); return b && !b.disabled; }, null, { timeout: 15000 });
    await pa.click(rigaRichiesta + ' .rd-b-riserva');
    await pa.waitForSelector(rigaRichiesta + ' .rd-riservata', { timeout: 10000 });
    tutte = await richieste();
    verifica('"Riserva a me": sulla richiesta resta scritto a chi è riservata', tutte[0].riservata === 'admin@studio.it' && tutte[0].riservataDal > 0, [tutte[0].riservata, tutte[0].riservataDal]);
    verifica('...l\'amministratore continua a vederla, segnata "Riservata", con il solo "Condividi", e il filtro la conta', (await pa.$$eval(rigaRichiesta + ' [data-riserva-radar]', b => b.map(x => x.textContent.trim()).join('|'))) === 'Condividi'
        && /Riservate a me \(1\)/.test(await pa.textContent('.rd-schede')), await pa.textContent('.rd-schede'));
    r = await chiama('radar-bandi', 'anna@studio.it', { azione: 'elenco' });
    verifica('...alla collega abilitata il servizio non la dà più: né la richiesta, né i conti', r.http === 200 && r.richieste.length === 0 && r.puoRiservare === false && Object.values(r.conti).every(n => n === 0) && !JSON.stringify(r).includes('Bianchi'), { http: r.http, conti: r.conti });
    r = await chiama('radar-bandi', 'anna@studio.it', { azione: 'aggiorna', id: idRichiesta, stato: 'evasa', notaInterna: 'la cambio lo stesso' });
    verifica('...e non gliela fa cambiare: per lei non esiste', r.http === 404 && (await richieste())[0].stato === 'in-monitoraggio' && /efficienza energetica/.test((await richieste())[0].notaInterna), r);
    r = await chiama('radar-bandi', 'anna@studio.it', { azione: 'riserva', id: idRichiesta, riservata: false });
    const confrontoAnna = await chiama('radar-bandi', 'anna@studio.it', { azione: 'confronta' });
    verifica('...non la condivide e non fa partire il confronto: sono cose dell\'amministratore', r.http === 403 && confrontoAnna.http === 403 && (await richieste())[0].riservata === 'admin@studio.it', [r.http, confrontoAnna.http]);
    const ctxAnna2 = await contesto(browser);
    const pn2 = await pagina(ctxAnna2);
    await entra(pn2, 'anna@studio.it');
    await apriRadar(pn2);
    const vistaAnna = (await pn2.textContent('#vista')).replace(/\s+/g, ' ');
    verifica('nell\'area la collega trova l\'elenco vuoto, senza traccia dell\'impresa', /Nessuna richiesta, per ora/.test(vistaAnna) && !/Bianchi/.test(vistaAnna) && await pn2.locator(rigaRichiesta).count() === 0
        && (await pn2.$$eval('.rd-kpi .kpi .valore', n => n.map(x => x.textContent.trim()))).join(',') === '0,0,0,0', vistaAnna.slice(0, 400));
    verifica('...senza "Riserva a me", senza i filtri di chi smista e senza "Confronta adesso"', await pn2.locator('[data-riserva-radar]').count() === 0 && await pn2.locator('.rd-tab-riservate').count() === 0 && await pn2.locator('.rd-tab-smistare').count() === 0 && await pn2.locator('#rd-confronta').count() === 0
        && /Confronto con i bandi/.test(vistaAnna));
    verifica('...e dal database continua a non leggerla', await diretto(pn2, 'leggi-una', idRichiesta) === 'permission-denied');
    await ctxAnna2.close();

    // il giorno dopo esce un bando nuovo: il lavoro programmato avvisa solo chi ha riservato
    bandiDiProva = fileBandi(BANDI_OGGI.concat([unBando('nazionale-energia', 'Transizione energetica nazionale', 'Nazionale', ['energia', 'export'], { apertura: '2020-01-01', chiusura: '2099-12-31' })]));
    await ilGiornoDopo();
    posta.length = 0;
    r = await lavoroProgrammato({});
    const senzaSegreto = r.http;
    r = await lavoroProgrammato({ Authorization: 'Bearer indovino' });
    verifica('il lavoro programmato non parte senza il suo segreto', senzaSegreto === 401 && r.http === 401 && posta.length === 0, [senzaSegreto, r.http]);
    r = await lavoroProgrammato({ Authorization: 'Bearer ' + process.env.CRON_SECRET });
    verifica('con il segreto fa il confronto: un bando nuovo, un avviso', r.http === 200 && r.ok === true && r.nuovi === 1 && r.mail === 1 && r.mailFallite === 0, r);
    mailBandi = posta[0] || { html: '', subject: '', text: '' };
    verifica('...che arriva SOLO a chi ha riservato la richiesta, non ai referenti', posta.length === 1 && aChi(mailBandi) === 'admin@studio.it' && !mailBandi.cc && !mailBandi.bcc && !DESTINATARI.some(d => aChi(mailBandi).includes(d)), posta.map(aChi));
    verifica('...lo dice, e dentro c\'è il bando nuovo (non quello già segnalato)', /\(solo per te\)/.test(mailBandi.subject) && /questa mail arriva solo a te/.test(mailBandi.html) && /\(riservata a te\)/.test(mailBandi.html) && mailBandi.html.includes(RISPOSTE.azienda)
        && mailBandi.html.includes('Transizione energetica nazionale') && !mailBandi.html.includes('Fondo macchinari del Veneto'), mailBandi.subject);
    r = await lavoroProgrammato({ Authorization: 'Bearer ' + process.env.CRON_SECRET });
    verifica('un secondo giro nello stesso giorno trova il lavoro già fatto', r.http === 200 && r.giaFatto === true && posta.length === 1, r);

    // nell'area: i due bandi sulla scheda, poi la richiesta si condivide di nuovo
    await pa.click('#rd-aggiorna');
    verifica('l\'amministratore, aggiornando, vede due bandi riconducibili', await pa.waitForFunction(s => /2 bandi riconducibili/.test((document.querySelector(s + ' .rd-con-bandi') || {}).textContent || ''), rigaRichiesta, { timeout: 15000 }).then(() => true, () => false), await pa.textContent(rigaRichiesta));
    await pa.click(rigaRichiesta + ' [data-apri-radar]');
    await pa.waitForSelector('.rd-scheda .rd-bandi-lista', { timeout: 10000 });
    const bandiScheda = await pa.$$eval('.rd-bandi-lista li', l => l.map(x => ({ id: x.dataset.bando, href: x.querySelector('a').getAttribute('href'), stato: x.querySelector('.rd-bando-stato').textContent, riga: x.querySelector('.hint').textContent })));
    verifica('nella scheda: i due bandi, prima il nazionale, ciascuno con il collegamento alla sua scheda sul sito', bandiScheda.map(b => b.id).join() === 'nazionale-energia,veneto-macchinari'
        && bandiScheda.every(b => b.href === SITO_VERO + '/bandi/#' + b.id), bandiScheda);
    verifica('...con lo stato, il perché e l\'avvertenza che è un\'indicazione da verificare', bandiScheda[0].stato === 'Aperto fino al 31/12/2099' && /perché: Energia e sostenibilità/.test(bandiScheda[0].riga) && /trovato il \d{2}\/\d{2}\/\d{4}/.test(bandiScheda[0].riga)
        && /indicazione da verificare/.test(await pa.textContent('.rd-bandi')), bandiScheda[0]);
    await scatto(pa, 'riservata-scheda');
    verifica('"Chi la vede": riservata a te, e in testa c\'è il cartellino', /Riservata a te dal \d{2}\/\d{2}\/\d{4}/.test(await pa.textContent('.rd-riserva')) && await pa.locator('.rd-testa .rd-riservata').count() === 1, await pa.textContent('.rd-riserva'));
    const postaPrima = posta.length;
    await pa.click('#rd-chi-la-vede .rd-b-condividi');
    await pa.waitForSelector('#rd-cond-si', { timeout: 10000 });
    verifica('"Condividi" dalla scheda: la conferma dice che la mail della richiesta è già partita, e non ne parte un\'altra', /è già partita: non ne parte un'altra/.test(await pa.textContent('#rd-cond-mail')), await pa.textContent('#rd-cond-mail'));
    await pa.click('#rd-cond-no');
    await pa.waitForSelector('.rd-scheda #rd-chi-la-vede', { timeout: 10000 });
    verifica('"Annulla" riporta alla scheda, e la richiesta resta riservata', await pa.locator('.rd-testa .rd-riservata').count() === 1 && (await richieste())[0].riservata === 'admin@studio.it');
    await pa.click('#rd-chi-la-vede .rd-b-condividi');
    await pa.waitForSelector('#rd-cond-si', { timeout: 10000 });
    await pa.click('#rd-cond-si');
    await pa.waitForFunction(() => { const b = document.querySelector('#rd-chi-la-vede [data-riserva-radar]'); return b && !b.disabled && b.textContent.trim() === 'Riserva a me' && !document.querySelector('#rd-cond-si'); }, null, { timeout: 10000 });
    tutte = await richieste();
    verifica('confermato: la richiesta non è più riservata, i suoi bandi restano, e non parte una seconda mail della richiesta', tutte[0].riservata === '' && tutte[0].riscontri.length === 2 && await pa.locator('.rd-testa .rd-riservata').count() === 0
        && posta.length === postaPrima && /Condivisa: la vede chi ha accesso/.test(await pa.textContent('#rd-chi-la-vede')), [tutte[0].riservata, tutte[0].riscontri.length, posta.length]);
    await pa.click('#rd-chiudi');
    r = await chiama('radar-bandi', 'anna@studio.it', { azione: 'elenco' });
    verifica('...e la collega la rivede, con i bandi riconducibili', r.http === 200 && r.richieste.length === 1 && r.richieste[0].riservata === false && r.richieste[0].riscontri.length === 2, { http: r.http, n: (r.richieste || []).length });
    // il bando uscito mentre era riservata l'ha saputo solo lui: ora che e' di tutti, al giro dopo arriva anche agli altri
    await ilGiornoDopo();
    posta.length = 0;
    r = await lavoroProgrammato({ Authorization: 'Bearer ' + process.env.CRON_SECRET });
    mailBandi = posta[0] || { html: '', subject: '' };
    verifica('il giorno dopo, il bando segnalato solo a lui arriva anche agli altri referenti (e quello che avevano già, no)', r.http === 200 && r.mail === 1 && posta.length === 1 && aChi(mailBandi) === DESTINATARI.join(', ')
        && mailBandi.html.includes('Transizione energetica nazionale') && !mailBandi.html.includes('Fondo macchinari del Veneto') && !/solo per te/.test(mailBandi.subject), [r, posta.map(aChi), mailBandi.subject]);
    await ilGiornoDopo();
    posta.length = 0;
    r = await lavoroProgrammato({ Authorization: 'Bearer ' + process.env.CRON_SECRET });
    verifica('...una volta sola: il giorno dopo ancora non c\'è più niente da dire', r.http === 200 && r.mail === 0 && posta.length === 0, [r, posta.map(aChi)]);
    /* Nel registro delle attivita', che leggono anche gli altri amministratori: il nome
       dell'impresa non c'e' finche' la richiesta e' da smistare o riservata; compare
       solo quando viene condivisa. */
    const registro = async () => JSON.parse(((await db.collection('archivio').doc('audit').get()).data() || {}).json || '[]');
    await finche(async () => (await registro()).filter(v => v.azione === 'Radar Bandi: richiesta condivisa').length === 2, 10000);
    const vociSmista = (await registro()).filter(v => /^Radar Bandi: richiesta (riservata|condivisa)$/.test(String(v.azione))).sort((a, b) => a.ts - b.ts);
    verifica('nel registro delle attività: condivisa, riservata, condivisa; la riserva senza il nome dell\'impresa', vociSmista.map(v => v.azione.split(' ').pop()).join() === 'condivisa,riservata,condivisa'
        && !JSON.stringify(vociSmista[1] || {}).includes('Bianchi'), vociSmista);
    const primaDiDecidere = (await registro()).filter(v => /^Radar Bandi: /.test(String(v.azione)) && vociSmista[0] && v.ts < vociSmista[0].ts && v.rif === idRichiesta);
    verifica('...e quello che l\'amministratore ha fatto prima di smistarla è annotato senza il nome', primaDiDecidere.length >= 1 && !JSON.stringify(primaDiDecidere).includes('Bianchi'), primaDiDecidere);
    bandiDiProva = null;

    console.log('\n== 7. I collaboratori esterni: vedono solo il Radar Bandi ==');
    const MARCO = 'marco@consulenti.example';
    const esterni = async () => (await db.collection('radarEsterni').get()).docs.map(d => Object.assign({ email: d.id }, d.data()));
    const esisteUtente = async email => (await db.collection('utenti').doc(email).get()).exists;
    const erroreEsterno = p => p.waitForFunction(() => { const e = document.getElementById('rde-errore'); return e && !e.hidden && e.textContent.trim(); }, null, { timeout: 10000 }).then(() => p.textContent('#rde-errore'), () => '');
    const rigaMarco = '.rde-riga[data-email="' + MARCO + '"]';
    // Prima ancora che l'amministratore lo aggiunga, qualcuno si crea da se' un accesso con
    // l'indirizzo del consulente, scegliendosi la password, e si tiene una sessione aperta.
    const PW_ALTRUI = 'Scelta-Da-Un-Altro-9!';
    const identita = (azione, corpo) => fetchVero('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:' + azione + '?key=finta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }).then(x => x.json());
    const conGettone = async (idToken, corpo) => {
        const x = await fetchVero(SERVIZIO + 'radar-bandi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ idToken: idToken }, corpo)) });
        return Object.assign({ http: x.status }, await x.json().catch(() => ({})));
    };
    const gettoneAltrui = (await identita('signUp', { email: MARCO, password: PW_ALTRUI, returnSecureToken: true })).idToken;
    r = await conGettone(gettoneAltrui, { azione: 'elenco' });
    verifica('un accesso che chiunque si crea con l\'indirizzo di un consulente, finché non è fra gli esterni, non apre niente', !!gettoneAltrui && r.http === 403 && !r.richieste, r);
    await new Promise(ok => setTimeout(ok, 1500));   // le sessioni si chiudono "da questo secondo in poi"
    await pa.keyboard.press('Escape');
    await apriRadar(pa);
    await pa.click('#rd-accessi');
    await pa.waitForSelector('#rda-tab-esterni', { timeout: 10000 });
    verifica('"Gestisci accessi" si apre sugli utenti, e in alto c\'è la scheda "Collaboratori esterni"',
        await pa.locator('#rda-tab-esterni').isVisible() && await pa.locator('.rd-ab').first().isVisible() && !(await pa.locator('#rde-aggiungi').isVisible()));
    await pa.click('#rda-tab-esterni');
    await pa.waitForSelector('#rde-aggiungi', { timeout: 10000 });
    verifica('...nella scheda degli esterni restano il modulo e "Chiudi": "Salva" riguarda le spunte degli utenti',
        !(await pa.locator('.rd-ab').first().isVisible()) && !(await pa.locator('#rda-si').isVisible()) && await pa.locator('#rda-no').isVisible());
    let bloccoEst = await pa.textContent('#rde-blocco');
    verifica('in "Gestisci accessi" c\'è il blocco dei collaboratori esterni, ancora vuoto, e dice che vedono solo il Radar Bandi',
        /Nessun collaboratore esterno/.test(bloccoEst) && /solo il Radar Bandi/.test(bloccoEst) && await pa.locator('.rde-riga').count() === 0, bloccoEst.slice(0, 300));
    await pa.fill('#rde-nome', 'Elena Verdi'); await pa.fill('#rde-email', 'elena@studio.it');
    await pa.click('#rde-aggiungi');
    let errEst = await erroreEsterno(pa);
    verifica('un indirizzo che è già un utente dell\'area non diventa un esterno', /già un utente/.test(errEst) && (await esterni()).length === 0, errEst);
    await pa.fill('#rde-nome', ''); await pa.fill('#rde-email', MARCO);
    await pa.click('#rde-aggiungi');
    errEst = await erroreEsterno(pa);
    verifica('senza nome non si aggiunge nessuno', /nome e il cognome/.test(errEst) && (await esterni()).length === 0, errEst);
    posta.length = 0;
    await pa.fill('#rde-nome', 'Marco Esterno'); await pa.fill('#rde-email', 'Marco@Consulenti.example'); await pa.fill('#rde-societa', 'Consulenti Associati');
    await pa.click('#rde-aggiungi');
    await pa.waitForSelector(rigaMarco, { timeout: 15000 });
    let es = await esterni();
    verifica('aggiunto un esterno: sta nell\'elenco tenuto dal servizio, con chi l\'ha aggiunto', es.length === 1 && es[0].email === MARCO && es[0].attivo === true && es[0].nome === 'Marco Esterno'
        && es[0].societa === 'Consulenti Associati' && es[0].creatoDa === 'admin@studio.it' && es[0].creato > 0, es);
    verifica('...e NON è un utente dell\'area', !(await esisteUtente(MARCO)));
    verifica('...ha il suo accesso', !!(await admin.auth().getUserByEmail(MARCO).catch(() => null)));
    r = await conGettone(gettoneAltrui, { azione: 'elenco' });
    verifica('...la sessione aperta prima da qualcun altro con il suo indirizzo non entra', r.http === 401 && !r.richieste, r);
    const ritenta = await identita('signInWithPassword', { email: MARCO, password: PW_ALTRUI, returnSecureToken: true });
    verifica('...e la password che quello si era scelto non vale più: si entra solo dalla mail', !ritenta.idToken && !!ritenta.error, ritenta.error || ritenta);
    await finche(async () => posta.length >= 1, 8000);
    const mailAccesso = posta.find(m => aChi(m) === MARCO) || {};
    verifica('...e gli parte la mail per impostare la password, che parla del Radar Bandi', posta.length === 1 && /Imposta la password/.test(String(mailAccesso.subject)) && /Radar Bandi/.test(String(mailAccesso.html)),
        posta.map(m => [m.to, m.subject]));
    const testoRiga = await pa.textContent(rigaMarco);
    verifica('la riga in elenco: nome, società, indirizzo e "non è ancora entrato"', ['Marco Esterno', 'Consulenti Associati', MARCO, 'Non è ancora entrato'].every(x => testoRiga.includes(x)), testoRiga);
    verifica('il modulo torna vuoto, pronto per il prossimo', await pa.inputValue('#rde-nome') === '' && await pa.inputValue('#rde-email') === '' && await pa.inputValue('#rde-societa') === '');
    verifica('la scheda conta gli esterni', /Collaboratori esterni \(1\)/.test(await pa.textContent('#rda-tab-esterni')), await pa.textContent('#rda-tab-esterni'));
    verifica('il riquadro "Accesso alla sezione" conta anche lui', /1 altro utente e 1 collaboratore esterno/.test((await pa.textContent('.rd-servizio')).replace(/\s+/g, ' ')), (await pa.textContent('.rd-servizio')).replace(/\s+/g, ' ').slice(-260));
    await pa.fill('#rde-nome', 'Marco Bis'); await pa.fill('#rde-email', MARCO);
    await pa.click('#rde-aggiungi');
    errEst = await erroreEsterno(pa);
    verifica('lo stesso indirizzo non si aggiunge due volte', /già fra i collaboratori esterni/.test(errEst) && (await esterni()).length === 1 && (await esterni())[0].nome === 'Marco Esterno', errEst);
    await pa.fill('#rde-nome', ''); await pa.fill('#rde-email', '');
    await pa.waitForTimeout(SCATTI ? 4500 : 0);   // gli avvisi a scomparsa se ne vanno, e la schermata resta pulita
    await pa.locator('#rde-blocco').scrollIntoViewIfNeeded();
    await scatto(pa, 'accessi-amministratore');

    // l'esterno: imposta la password dal collegamento della mail, come farebbe davvero
    const ctxMarco = await contesto(browser);
    const pm = await pagina(ctxMarco);
    const linkPw = /href="([^"]*reimposta\.html\?[^"]+)"/.exec(String(mailAccesso.html || ''));
    verifica('la mail porta alla pagina per scegliere la password', !!linkPw, String(mailAccesso.html || '').slice(0, 300));
    if (linkPw) {
        await pm.goto(inLocale(linkPw[1]));
        await pm.waitForSelector('#form-reset:not(.hidden)', { timeout: 20000 });
        verifica('...che riconosce il suo indirizzo', await pm.inputValue('#reset-email') === MARCO, await pm.inputValue('#reset-email'));
        await pm.fill('#p1', PW); await pm.fill('#p2', PW);
        await pm.click('#btn-salva');
        verifica('...e la password si imposta', await pm.waitForFunction(() => /Password impostata/.test(document.getElementById('sottotitolo').textContent), null, { timeout: 15000 }).then(() => true, () => false), await pm.textContent('#sottotitolo'));
    }
    await entra(pm, MARCO);
    verifica('l\'esterno entra, e nel menu ha una voce sola: Radar Bandi', (await menu(pm)).join(',') === 'radar', await menu(pm));
    await pm.waitForSelector('#rd-tab tbody tr.rd-riga', { timeout: 15000 });
    verifica('...l\'area gli si apre direttamente lì, con la richiesta', /Radar Bandi/.test(await pm.textContent('#vista h1')) && /Officine Bianchi/.test(await pm.textContent('#rd-tab')), await pm.textContent('#vista h1'));
    verifica('...sotto il suo nome c\'è scritto chi è', /Marco Esterno/.test(await pm.textContent('#utente-nome')) && /Collaboratore esterno/.test(await pm.textContent('#utente-ruolo')), [await pm.textContent('#utente-nome'), await pm.textContent('#utente-ruolo')]);
    verifica('...senza il manuale dell\'area e senza colleghi connessi', !(await pm.isVisible('#btn-manuale')) && (await pm.textContent('#presenza-box')).trim() === '', await pm.textContent('#presenza-box'));
    await scatto(pm, 'esterno-radar');
    const servizioMarco = (await pm.textContent('.rd-servizio')).replace(/\s+/g, ' ');
    verifica('...senza "Gestisci accessi", senza la newsletter di presentazione e senza gli indirizzi interni degli avvisi',
        await pm.locator('#rd-accessi').count() === 0 && await pm.locator('#rd-esterni').count() === 0 && await pm.locator('#rd-newsletter').count() === 0 && !DESTINATARI.some(d => servizioMarco.toLowerCase().includes(d))
        && !servizioMarco.toLowerCase().includes(SMISTA) && /le richieste che lo studio ha condiviso/.test(servizioMarco) && await pm.locator('[data-riserva-radar]').count() === 0, servizioMarco);
    for (const vista of ['dashboard', 'incarichi', 'persone', 'newsletter', 'eventi', 'utenti', 'registro', 'dati']) {
        await pm.evaluate(v => { location.hash = '#' + v; }, vista);
    }
    await pm.reload();
    await pm.waitForSelector('#nav-principale .nav-voce', { timeout: 25000 });
    await pm.waitForSelector('#rd-corpo', { timeout: 15000 });
    verifica('ricaricando la pagina resta dentro, sempre e solo nel Radar Bandi (anche con un\'altra sezione nell\'indirizzo)', (await menu(pm)).join(',') === 'radar' && /Radar Bandi/.test(await pm.textContent('#vista h1')), [await menu(pm), await pm.textContent('#vista h1')]);
    await pm.waitForSelector('#rd-tab tbody tr.rd-riga', { timeout: 15000 });
    await pm.click('#rd-tab tbody tr.rd-riga');
    await pm.waitForSelector('.rd-scheda', { timeout: 10000 });
    verifica('apre la richiesta: legge la nota interna e non ha "Elimina"', /efficienza energetica/.test(await pm.inputValue('#rd-nota')) && await pm.locator('#rd-elimina').count() === 0);
    await pm.click('.rd-passo[data-stato="evasa"]');
    await pm.waitForFunction(() => { const a = document.querySelector('.rd-passo.attivo'); return a && a.dataset.stato === 'evasa'; }, null, { timeout: 10000 });
    tutte = await richieste();
    verifica('la lavora: "Evasa", con il suo indirizzo nella storia', tutte[0].stato === 'evasa' && tutte[0].storia.length === 4 && tutte[0].storia[3].da === MARCO, tutte[0].storia);
    await pm.click('#rd-chiudi');
    es = await esterni();
    verifica('il servizio segna quando è entrato', es[0].ultimoAccesso > 0, es[0]);

    // dalla console del browser, a mano: il database non gli da' niente
    const letture = [await diretto(pm, 'leggi-utenti'), await diretto(pm, 'leggi-scheda', 'admin@studio.it'), await diretto(pm, 'leggi-scheda', MARCO), await diretto(pm, 'leggi-archivio', 'incarichi'),
        await diretto(pm, 'leggi-archivio', 'persone'), await diretto(pm, 'leggi-archivio', 'ruoli'), await diretto(pm, 'leggi-archivio', 'sondaggi'), await diretto(pm, 'leggi-richieste'),
        await diretto(pm, 'leggi-una', idRichiesta), await diretto(pm, 'leggi-esterni'), await diretto(pm, 'leggi-esterno', MARCO)];
    verifica('dal database non legge niente: né utenti, né archivi, né richieste, né l\'elenco degli esterni', letture.every(x => x === 'permission-denied'), letture);
    const scritture = [await diretto(pm, 'crea-utente', MARCO), await diretto(pm, 'abilita', 'elena@studio.it'), await diretto(pm, 'scrivi-esterno', MARCO), await diretto(pm, 'scrivi-esterno', 'amico@consulenti.example'),
        await diretto(pm, 'cambia-stato', idRichiesta), await diretto(pm, 'scrivi-archivio', 'incarichi')];
    verifica('...e non scrive niente: non si fa utente, non abilita altri, non tocca gli archivi', scritture.every(x => x === 'permission-denied') && !(await esisteUtente(MARCO)) && (await esterni()).length === 1
        && (await scheda('elena@studio.it')).radar !== true, scritture);
    // le altre porte del servizio, col suo accesso
    const porte = [['newsletter', { azione: 'elenco' }], ['iscrizioni', {}], ['presenze', {}], ['revisore', { azione: 'leggi' }], ['circolarizzazioni', { azione: 'elenco' }], ['andamento-newsletter', {}],
        ['programma-newsletter', { azione: 'stato', campagne: [] }], ['importa-iscrizioni', {}], ['invia-newsletter', {}], ['invia-comunicazione', {}], ['abilita-utente', { email: MARCO }], ['sblocco-incarico', { azione: 'richiedi' }]];
    const esitiPorte = [];
    for (const [porta, corpo] of porte) esitiPorte.push(porta + ' ' + (await chiama(porta, MARCO, corpo)).http);
    verifica('le altre porte del servizio gli rispondono tutte di no', esitiPorte.every(x => / 403$/.test(x)), esitiPorte);
    r = await chiama('radar-bandi', MARCO, { azione: 'elenco' });
    verifica('dal Radar Bandi riceve le richieste, ma non gli indirizzi interni né l\'elenco degli altri esterni', r.http === 200 && r.esterno === true && r.admin === false && r.richieste.length === 1
        && Array.isArray(r.destinatari) && r.destinatari.length === 0 && r.esterni === undefined && r.smista === '' && Array.isArray(r.altri) && r.altri.length === 0 && !JSON.stringify([r.destinatari, r.altri, r.smista]).includes('@'),
        { http: r.http, esterno: r.esterno, destinatari: r.destinatari, esterni: r.esterni, smista: r.smista, altri: r.altri });
    // una richiesta che l'amministratore riserva a se': l'esterno non la vede piu', finche' resta riservata
    await chiama('radar-bandi', 'admin@studio.it', { azione: 'riserva', id: idRichiesta, riservata: true });
    r = await chiama('radar-bandi', MARCO, { azione: 'elenco' });
    const cambioEsterno = await chiama('radar-bandi', MARCO, { azione: 'aggiorna', id: idRichiesta, stato: 'nuova' });
    const riservaEsterno = await chiama('radar-bandi', MARCO, { azione: 'riserva', id: idRichiesta, riservata: false });
    verifica('una richiesta che l\'amministratore riserva a sé l\'esterno non la vede più, non la cambia e non la condivide', r.http === 200 && r.richieste.length === 0 && r.puoRiservare === false
        && cambioEsterno.http === 404 && riservaEsterno.http === 403 && (await richieste())[0].stato === 'evasa' && (await richieste())[0].riservata === 'admin@studio.it', [r.http, (r.richieste || []).length, cambioEsterno.http, riservaEsterno.http]);
    await chiama('radar-bandi', 'admin@studio.it', { azione: 'riserva', id: idRichiesta, riservata: false });
    r = await chiama('radar-bandi', MARCO, { azione: 'elenco' });
    verifica('...condivisa di nuovo, la rivede', r.http === 200 && r.richieste.length === 1 && r.richieste[0].riservata === false, { http: r.http, n: (r.richieste || []).length });
    const vietate = [];
    for (const corpo of [{ azione: 'elimina', id: idRichiesta }, { azione: 'esterni' }, { azione: 'esterno-salva', email: 'amico@consulenti.example', nome: 'Un Amico' }, { azione: 'esterno-salva', email: MARCO, nome: 'Marco Capo' }, { azione: 'esterno-elimina', email: MARCO }])
        vietate.push(corpo.azione + ' ' + (await chiama('radar-bandi', MARCO, corpo)).http);
    verifica('...non elimina richieste e non gestisce gli accessi, nemmeno chiamando il servizio da sé', vietate.every(x => / 403$/.test(x)) && (await richieste()).length === 1 && (await esterni()).length === 1 && (await esterni())[0].nome === 'Marco Esterno', vietate);

    // l'amministratore vede il suo lavoro, per nome
    await pa.keyboard.press('Escape');
    await apriRadar(pa);
    await pa.click('#rd-aggiorna');
    await pa.waitForFunction(() => Array.from(document.querySelectorAll('.rd-kpi .kpi .valore')).map(x => x.textContent.trim()).join(',') === '0,0,0,1', null, { timeout: 15000 }).catch(() => { });
    await pa.click('#rd-tab tbody tr.rd-riga');
    await pa.waitForSelector('.rd-scheda', { timeout: 10000 });
    verifica('l\'amministratore legge nella storia chi ha chiuso la richiesta: l\'esterno, per nome', /Marco Esterno \(esterno\)/.test(await pa.textContent('.rd-scheda')), (await pa.textContent('.rd-scheda')).slice(-300));
    await pa.click('#rd-chiudi');

    // poi lo sospende: da quel momento e' fuori. Ci arriva dal pulsante della pagina,
    // che apre la finestra direttamente sulla scheda degli esterni
    await pa.click('#rd-esterni');
    await pa.waitForSelector(rigaMarco, { timeout: 10000 });
    verifica('il pulsante "Collaboratori esterni" della pagina apre la finestra già su quella scheda, con il modulo in vista',
        await pa.locator('#rde-nome').isVisible() && await pa.getAttribute('#rda-tab-esterni', 'aria-selected') === 'true' && !(await pa.locator('.rd-ab').first().isVisible()));
    verifica('l\'amministratore vede quando è entrato l\'ultima volta', await finche(async () => /Ultimo accesso: \d{2}\/\d{2}\/\d{4}/.test(await pa.textContent(rigaMarco)), 10000), await pa.textContent(rigaMarco));
    posta.length = 0;
    // gli avvisi restano a video qualche secondo: si tolgono quelli di prima ("Aggiunto..."),
    // cosi' quello che si legge qui e' di sicuro la risposta a QUESTO clic
    await pa.evaluate(() => document.querySelectorAll('#toast-area .toast').forEach(t => t.remove()));
    await pa.click(rigaMarco + ' .rde-b-mail');
    const avvisoMail = await pa.waitForFunction(() => Array.from(document.querySelectorAll('#toast-area .toast')).map(t => t.textContent).find(t => /mail/i.test(t)), null, { timeout: 10000 }).then(h => h.jsonValue(), () => '');
    verifica('"Rimanda la mail di accesso" a pochi minuti dalla prima: il servizio non la rimanda, e l\'area lo dice chiaro', /NON inviata/.test(avvisoMail) && posta.length === 0, [avvisoMail, posta.length]);
    await pa.click(rigaMarco + ' .rde-b-stato');
    await pa.waitForSelector(rigaMarco + '.rde-sospeso', { timeout: 10000 });
    await pa.waitForTimeout(SCATTI ? 4500 : 0);
    await scatto(pa, 'accessi-sospeso');
    verifica('sospeso: lo dice l\'elenco, e la riga lo mostra', (await esterni())[0].attivo === false && /Sospeso: non può entrare/.test(await pa.textContent(rigaMarco)) && await pa.locator(rigaMarco + ' .rde-b-mail').count() === 0, await pa.textContent(rigaMarco));
    r = await chiama('radar-bandi', MARCO, { azione: 'elenco' });
    verifica('...il servizio non gli dà più le richieste', r.http === 403 && !r.richieste, r);
    await pm.click('#rd-aggiorna');
    verifica('...e alla prima lettura l\'area lo riporta alla schermata di accesso', await pm.waitForSelector('#schermata-login:not(.hidden)', { timeout: 15000 }).then(() => true, () => false) && !(await pm.isVisible('#app')));
    await pm.fill('#login-email', MARCO); await pm.fill('#login-password', PW);
    await pm.click('#form-login button[type="submit"]');
    const rifiuto = await pm.waitForFunction(() => { const e = document.getElementById('login-errore'); return e && !e.classList.contains('hidden') && e.textContent.trim(); }, null, { timeout: 15000 }).then(h => h.jsonValue(), () => '');
    verifica('...se riprova a entrare, non entra', /non abilitata/i.test(rifiuto) && !(await pm.isVisible('#app')), rifiuto);

    // riattivato, rientra; tolto, e' fuori per sempre
    await pa.click(rigaMarco + ' .rde-b-stato');
    await pa.waitForSelector(rigaMarco + ':not(.rde-sospeso)', { timeout: 10000 });
    verifica('riattivato: può di nuovo entrare', (await esterni())[0].attivo === true);
    await entra(pm, MARCO);
    verifica('...e rientra, sempre e solo nel Radar Bandi', (await menu(pm)).join(',') === 'radar', await menu(pm));
    await pa.click(rigaMarco + ' .rde-b-togli');
    verifica('"Togli" chiede conferma sul pulsante, e al primo clic non toglie niente', /Confermi\?/.test(await pa.textContent(rigaMarco + ' .rde-b-togli')) && (await esterni()).length === 1, await pa.textContent(rigaMarco + ' .rde-b-togli'));
    await pa.click(rigaMarco + ' .rde-b-togli');
    verifica('tolto, al secondo clic: nell\'elenco non c\'è più', await finche(async () => (await esterni()).length === 0, 10000) && await pa.waitForSelector(rigaMarco, { state: 'detached', timeout: 10000 }).then(() => true, () => false), await esterni());
    verifica('...e il riquadro degli accessi torna a contare solo la collega', !/collaborator[ei] estern[oi]/.test((await pa.textContent('.rd-servizio')).replace(/\s+/g, ' ')), (await pa.textContent('.rd-servizio')).replace(/\s+/g, ' ').slice(-260));
    await pm.reload();
    verifica('...lui, ricaricando la pagina, si ritrova alla schermata di accesso', await pm.waitForSelector('#schermata-login:not(.hidden)', { timeout: 20000 }).then(() => true, () => false) && !(await pm.isVisible('#app')));
    r = await chiama('radar-bandi', MARCO, { azione: 'profilo' });
    verifica('...e il servizio non lo riconosce più, anche se l\'accesso (email e password) esiste ancora', r.http === 403 && !!(await admin.auth().getUserByEmail(MARCO).catch(() => null)), r);
    await ctxMarco.close();

    console.log('\n== 8. Il diario dei messaggi con chi ha mandato la richiesta ==');
    const SARA = 'sara@consulenti.example';
    const diari = async () => (await db.collection('radarDiari').get()).docs.map(d => Object.assign({ id: d.id }, d.data()));
    const collegamentoDiario = m => ((/href="([^"]*\/bandi\/radar\/diario\/\?r=[^"]+)"/.exec(String((m || {}).html || '')) || [])[1] || '').replace(/&amp;/g, '&');
    const messaggiArea = p => p.$$eval('#rd-diario-messaggi .rd-msg', t => t.map(x => ({ da: x.dataset.da, chi: x.querySelector('.rd-msg-chi').textContent.trim(), testo: x.querySelector('.rd-msg-testo').textContent })));
    const messaggiPagina = p => p.$$eval('#messaggi .msg', t => t.map(x => ({ da: x.dataset.da, chi: x.querySelector('.msg-chi b').textContent.trim(), testo: x.querySelector('.msg-testo').textContent })));
    const quantiInArea = (p, n) => p.waitForFunction(q => document.querySelectorAll('#rd-diario-messaggi .rd-msg').length === q, n, { timeout: 15000 }).then(() => true, () => false);
    const quantiInPagina = (p, n) => p.waitForFunction(q => document.querySelectorAll('#messaggi .msg').length === q, n, { timeout: 15000 }).then(() => true, () => false);
    const cartellino = p => p.$eval(rigaRichiesta + ' [data-diario-radar]', b => b.textContent.trim() + (b.classList.contains('rd-diario-attn') ? ' !' : '')).catch(() => '');
    const dallaPagina = async corpo => {
        const x = await fetchVero(SERVIZIO + 'radar-diario', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8', 'x-forwarded-for': '203.0.113.77' }, body: JSON.stringify(corpo) });
        return Object.assign({ http: x.status }, await x.json().catch(() => ({})));
    };
    const PRIMO = 'Buongiorno, per il fotovoltaico ha già un preventivo? Ci serve per capire quale bando è adatto.';
    const RISPOSTA = 'Sì, ho il preventivo: 180.000 euro più IVA.\nLo posso mandare quando volete.';
    const SECONDO = 'Bene. Il bando regionale apre a gennaio: le scrivo qui appena esce.';

    // l'amministratore apre il diario dalla scheda della richiesta
    await pa.keyboard.press('Escape');
    await apriRadar(pa);
    await pa.click('#rd-aggiorna');
    await pa.waitForSelector(rigaRichiesta, { timeout: 15000 });
    verifica('all\'inizio non c\'è nessun diario: in elenco nessun cartellino, e "Risposte da leggere (0)"', (await diari()).length === 0 && await pa.locator('[data-diario-radar]').count() === 0
        && /Risposte da leggere \(0\)/.test(await pa.textContent('.rd-schede')), await pa.textContent('.rd-schede'));
    await pa.click(rigaRichiesta);
    await pa.waitForSelector('#rd-diario-sez', { timeout: 10000 });
    let sezDiario = await pa.textContent('#rd-diario-sez');
    verifica('nella scheda c\'è "Diario con il cliente", che spiega come funziona', /Nessun messaggio, per ora/.test(sezDiario) && /riceve una mail che lo avvisa/.test(sezDiario) && /senza nome utente e password/.test(sezDiario) && /Scrivi nel diario/.test(sezDiario), sezDiario);
    await pa.click('#rd-apri-diario');
    await pa.waitForSelector('#rd-diario-testo', { timeout: 15000 });
    verifica('aprire un diario vuoto non scrive niente in archivio', (await diari()).length === 0 && /Nessun messaggio, per ora/.test(await pa.textContent('#rd-diario-messaggi'))
        && await pa.locator('#rd-diario-avvisa').count() === 0 && await pa.locator('#rd-diario-rigenera').count() === 0);
    posta.length = 0; versoIlServizio.length = 0;
    await viaGliAvvisi(pa);
    await pa.fill('#rd-diario-testo', PRIMO);
    await pa.click('#rd-diario-invia');
    let avvDiario = await messaggio(pa, 'Messaggio inviato');
    await quantiInArea(pa, 1);
    let dia = (await diari())[0] || { messaggi: [] };
    verifica('l\'amministratore scrive il primo messaggio: il diario è in archivio, con chi l\'ha scritto', (await diari()).length === 1 && dia.id === idRichiesta && dia.messaggi.length === 1 && dia.messaggi[0].da === 'studio'
        && dia.messaggi[0].autore === 'admin@studio.it' && dia.messaggi[0].nome === 'Admin Di Prova' && dia.messaggi[0].testo === PRIMO && dia.giro === 1 && dia.apertoDa === 'admin@studio.it', dia);
    verifica('...e sulla richiesta resta la sintesi: un messaggio, l\'ultimo dello studio', ((await richieste())[0].diario || {}).messaggi === 1 && (await richieste())[0].diario.ultimoDa === 'studio' && (await richieste())[0].stato === 'evasa', (await richieste())[0].diario);
    verifica('...l\'area lo dice: "Lucia Bianchi riceve una mail con il collegamento al diario"', /Messaggio inviato: Lucia Bianchi riceve una mail con il collegamento al diario/.test(avvDiario), avvDiario);
    await finche(async () => posta.length >= 1, 8000);
    const mailDiario = posta[0] || {};
    const linkDiario = collegamentoDiario(mailDiario);
    verifica('al cliente parte UNA mail: "hai una nuova comunicazione", con il collegamento personale', posta.length === 1 && aChi(mailDiario) === CLIENTE && /^Radar Bandi: hai una nuova comunicazione/.test(String(mailDiario.subject))
        && linkDiario.startsWith(SITO_VERO + '/bandi/radar/diario/?r=' + idRichiesta + '&t=') && /Leggi e rispondi/.test(String(mailDiario.html)), posta.map(m => [aChi(m), m.subject]));
    verifica('...che dice chi ha scritto, ma NON porta il testo del messaggio, né l\'indirizzo di chi l\'ha scritto', /Te l'ha scritta Admin Di Prova\./.test(String(mailDiario.text)) && !/preventivo|fotovoltaico/.test(String(mailDiario.html) + String(mailDiario.text))
        && !(String(mailDiario.html) + String(mailDiario.text)).includes('admin@studio.it') && /senza nome utente e senza password/.test(String(mailDiario.text)) && /Non inoltrare questa mail/.test(String(mailDiario.text)), String(mailDiario.text));
    verifica('...e chi risponde alla mail, invece che dalla pagina, scrive a chi smista le richieste', String(mailDiario.replyTo || '').toLowerCase() === SMISTA, mailDiario.replyTo);
    let statoDiario = await pa.textContent('#rd-diario-stato').catch(() => '');
    verifica('nel diario, sotto il messaggio: il cliente non l\'ha ancora aperto, l\'avviso è partito', /non ha ancora aperto l'ultimo messaggio: l'avviso per email è partito il /.test(statoDiario) && /^Tu/.test((await messaggiArea(pa))[0].chi), statoDiario);
    r = await chiama('radar-bandi', 'admin@studio.it', { azione: 'diario', id: idRichiesta });
    verifica('il collegamento del cliente nell\'area non c\'è: né a video, né in quello che risponde il servizio', r.http === 200 && r.diario.messaggi.length === 1 && !/diario\/\?r=|"giro"/.test(JSON.stringify(r))
        && !JSON.stringify(r).includes(linkDiario.split('&t=')[1]) && !(await pa.textContent('.rd-diario')).includes('/bandi/radar/diario/'), Object.keys(r.diario || {}));
    await finche(async () => (await registro()).some(v => v.azione === 'Radar Bandi: messaggio al cliente nel diario'), 10000);
    const vociDiario = (await registro()).filter(v => /nel diario$/.test(String(v.azione)));
    verifica('nel registro delle attività resta che ha scritto, non che cosa', vociDiario.length === 1 && vociDiario[0].rif === idRichiesta && !JSON.stringify(vociDiario).includes('preventivo'), vociDiario);
    await scatto(pa, 'diario-area-primo');

    // il cliente: apre il collegamento della mail. Nessun accesso, nessuna password
    const ctxLucia = await contesto(browser);
    const pl = await pagina(ctxLucia);
    await pl.goto(inLocale(linkDiario));
    await quantiInPagina(pl, 1);
    let inPagina = await messaggiPagina(pl);
    verifica('il cliente apre il collegamento ed è dentro, senza nome utente e password: legge il messaggio, con il nome di chi l\'ha scritto', inPagina.length === 1 && inPagina[0].da === 'studio' && inPagina[0].chi === 'Admin Di Prova' && inPagina[0].testo === PRIMO
        && /Buongiorno Lucia/.test(await pl.textContent('#titolo')) && await pl.locator('input[type="password"]').count() === 0, [inPagina, await pl.textContent('#titolo')]);
    verifica('...riconosce la sua richiesta, e della pagina fanno parte solo i messaggi: nessun indirizzo dello studio', /Officine Bianchi Srl/.test(await pl.textContent('#quale')) && !(await pl.content()).includes('admin@studio.it') && !(await pl.content()).includes('@studio.it'), await pl.textContent('#quale'));
    verifica('...la pagina parla con il servizio vero, alla porta del diario, senza richiesta preliminare', versoIlServizio.some(v => v.porta === 'radar-diario' && /^text\/plain/.test(v.tipo)), versoIlServizio);
    verifica('...e in archivio resta quando l\'ha aperto', await finche(async () => ((await diari())[0] || {}).lettoCliente > 0, 8000));
    posta.length = 0;
    await pl.fill('#testo', RISPOSTA);
    await pl.click('#btnInvia');
    await quantiInPagina(pl, 2);
    inPagina = await messaggiPagina(pl);
    verifica('risponde dalla pagina: il suo messaggio compare sotto, firmato "Tu"', inPagina.length === 2 && inPagina[1].da === 'cliente' && inPagina[1].chi === 'Tu' && inPagina[1].testo === RISPOSTA
        && /Messaggio inviato/.test(await pl.textContent('#esito')) && await pl.inputValue('#testo') === '', [inPagina, await pl.textContent('#esito')]);
    dia = (await diari())[0];
    verifica('...è nel diario, a nome suo', dia.messaggi.length === 2 && dia.messaggi[1].da === 'cliente' && dia.messaggi[1].testo === RISPOSTA && dia.messaggi[1].nome === 'Lucia Bianchi' && dia.messaggi[1].autore === '', dia.messaggi[1]);
    await finche(async () => posta.length >= 1, 8000);
    const mailRisposta = posta[0] || {};
    verifica('a chi ha scritto parte la mail "risposta nel diario", con il testo della risposta', posta.length === 1 && aChi(mailRisposta) === 'admin@studio.it' && String(mailRisposta.subject) === 'Radar Bandi - Officine Bianchi Srl: risposta nel diario'
        && /Sì, ho il preventivo: 180\.000 euro più IVA\./.test(String(mailRisposta.html)) && /Lucia Bianchi \(Officine Bianchi Srl\) ha risposto/.test(String(mailRisposta.text)), posta.map(m => [aChi(m), m.subject]));
    verifica('...senza il collegamento personale del cliente; rispondendo alla mail si scrive a lui', !/diario\/\?r=/.test(String(mailRisposta.html) + String(mailRisposta.text)) && String(mailRisposta.replyTo || '').toLowerCase() === CLIENTE
        && /area-riservata/.test(String(mailRisposta.html)), mailRisposta.replyTo);
    await scatto(pl, 'diario-cliente');

    // nell'area: la risposta e' da leggere
    await pa.click('#rd-diario-chiudi');
    await pa.click('#rd-aggiorna');
    await pa.waitForFunction(s => { const b = document.querySelector(s + ' [data-diario-radar]'); return b && /Risposta da leggere/.test(b.textContent); }, rigaRichiesta, { timeout: 15000 }).catch(() => { });
    verifica('nell\'elenco dell\'area la richiesta ha il cartellino "Risposta da leggere", e il filtro conta "Risposte da leggere (1)"', (await cartellino(pa)) === 'Risposta da leggere !' && /Risposte da leggere \(1\)/.test(await pa.textContent('.rd-schede'))
        && await pa.locator('.rd-schede .rd-tab-diario.rd-tab-attn').count() === 1, [await cartellino(pa), await pa.textContent('.rd-schede')]);
    await scatto(pa, 'diario-area-elenco');
    await pa.click(rigaRichiesta + ' [data-diario-radar]');
    await quantiInArea(pa, 2);
    let inArea = await messaggiArea(pa);
    statoDiario = await pa.textContent('#rd-diario-stato').catch(() => '');
    verifica('il cartellino apre il diario: i due messaggi, il suo e quello di Lucia Bianchi', inArea.length === 2 && inArea[0].da === 'studio' && /^Tu/.test(inArea[0].chi) && inArea[1].da === 'cliente' && /^Lucia Bianchi\s*cliente/.test(inArea[1].chi) && inArea[1].testo === RISPOSTA, inArea);
    verifica('...con scritto quando il cliente ha aperto il diario', /Il cliente ha aperto il diario il /.test(statoDiario), statoDiario);
    await pa.waitForFunction(s => { const b = document.querySelector(s + ' [data-diario-radar]'); return b && /Diario: 2 messaggi/.test(b.textContent); }, rigaRichiesta, { timeout: 10000 }).catch(() => { });
    verifica('aperto il diario, la risposta non è più da leggere: "Diario: 2 messaggi" e "Risposte da leggere (0)"', (await cartellino(pa)) === 'Diario: 2 messaggi' && /Risposte da leggere \(0\)/.test(await pa.textContent('.rd-schede')), [await cartellino(pa), await pa.textContent('.rd-schede')]);
    await scatto(pa, 'diario-area');

    // gli altri: la collega abilitata lo legge, chi non e' abilitato no
    r = await chiama('radar-bandi', 'anna@studio.it', { azione: 'elenco' });
    verifica('per la collega abilitata, che non l\'ha ancora aperto, la risposta è da leggere', r.http === 200 && r.richieste.length === 1 && r.richieste[0].diario.messaggi === 2 && r.richieste[0].diario.daLeggere === true
        && r.richieste[0].diario.letture === undefined, (r.richieste || []).map(x => x.diario));
    r = await chiama('radar-bandi', 'anna@studio.it', { azione: 'diario', id: idRichiesta });
    verifica('...lo apre e legge i due messaggi; da lì per lei è letto', r.http === 200 && r.diario.messaggi.length === 2 && r.richiesta.diario.daLeggere === false
        && (await chiama('radar-bandi', 'anna@studio.it', { azione: 'elenco' })).richieste[0].diario.daLeggere === false, r.richiesta && r.richiesta.diario);
    const senzaDiritto = [(await chiama('radar-bandi', 'elena@studio.it', { azione: 'diario', id: idRichiesta })).http, (await chiama('radar-bandi', 'elena@studio.it', { azione: 'diario-scrivi', id: idRichiesta, testo: 'Da sola' })).http,
        (await chiama('radar-bandi', '', { azione: 'diario', id: idRichiesta })).http, (await chiama('radar-bandi', 'anna@studio.it', { azione: 'diario-collegamento', id: idRichiesta })).http];
    verifica('chi non è abilitato, o non ha un accesso, il diario non lo legge e non lo scrive; il collegamento lo rigenera solo l\'amministratore', senzaDiritto.join() === '403,403,401,403' && (await diari())[0].messaggi.length === 2 && (await diari())[0].giro === 1, senzaDiritto);

    // un collaboratore esterno: lo aggiunge l'amministratore (la mail e la password scelta
    // dal collegamento sono provate al punto 7: qui la password gliela si da' direttamente)
    posta.length = 0;
    r = await chiama('radar-bandi', 'admin@studio.it', { azione: 'esterno-salva', email: SARA, nome: 'Sara Consulente', societa: 'Consulenti Associati' });
    await admin.auth().updateUser((await admin.auth().getUserByEmail(SARA)).uid, { password: PW });
    await new Promise(ok => setTimeout(ok, 1500));   // le sessioni valgono "da questo secondo in poi"
    const ctxSara = await contesto(browser);
    const ps = await pagina(ctxSara);
    await entra(ps, SARA);
    await ps.waitForSelector(rigaRichiesta, { timeout: 15000 });
    verifica('il collaboratore esterno entra e vede la richiesta con "Risposta da leggere": lui il diario non l\'ha ancora aperto', r.http === 200 && (await menu(ps)).join(',') === 'radar' && (await cartellino(ps)) === 'Risposta da leggere !', [r.http, await cartellino(ps)]);
    await ps.click(rigaRichiesta + ' [data-diario-radar]');
    await quantiInArea(ps, 2);
    inArea = await messaggiArea(ps);
    verifica('...apre il diario e legge tutti e due i messaggi, con il nome di chi ha scritto', inArea.length === 2 && /^Admin Di Prova/.test(inArea[0].chi) && /^Lucia Bianchi/.test(inArea[1].chi), inArea);
    verifica('...può scrivere e rimandare l\'avviso, non rigenerare il collegamento', await ps.locator('#rd-diario-invia').count() === 1 && await ps.locator('#rd-diario-avvisa').count() === 1 && await ps.locator('#rd-diario-rigenera').count() === 0);
    posta.length = 0;
    await viaGliAvvisi(ps);
    await ps.fill('#rd-diario-testo', SECONDO);
    await ps.keyboard.press('Control+Enter');
    avvDiario = await messaggio(ps, 'Messaggio inviato');
    await quantiInArea(ps, 3);
    dia = (await diari())[0];
    verifica('scrive anche lui (con Ctrl+Invio): il messaggio è nel diario con il suo nome e il suo indirizzo', dia.messaggi.length === 3 && dia.messaggi[2].da === 'studio' && dia.messaggi[2].autore === SARA && dia.messaggi[2].nome === 'Sara Consulente' && dia.messaggi[2].testo === SECONDO
        && /Messaggio inviato/.test(avvDiario), dia.messaggi[2]);
    await finche(async () => posta.length >= 1, 8000);
    verifica('...al cliente, che il diario l\'aveva aperto, parte un nuovo avviso: dice il nome dell\'esterno, non la società né l\'indirizzo', posta.length === 1 && aChi(posta[0]) === CLIENTE && /Te l'ha scritta Sara Consulente\./.test(String(posta[0].text))
        && !/Consulenti Associati|consulenti\.example|Il bando regionale/.test(String(posta[0].html) + String(posta[0].text)) && collegamentoDiario(posta[0]) === linkDiario, posta.map(m => [aChi(m), m.subject]));
    r = await chiama('radar-bandi', SARA, { azione: 'diario-collegamento', id: idRichiesta });
    verifica('...il collegamento del cliente non lo rigenera nemmeno chiamando il servizio da sé', r.http === 403 && (await diari())[0].giro === 1, r);
    const dalDatabase = [await diretto(ps, 'leggi-diari'), await diretto(ps, 'leggi-diario', idRichiesta), await diretto(ps, 'scrivi-diario', idRichiesta), await diretto(pa, 'leggi-diari'), await diretto(pa, 'leggi-diario', idRichiesta), await diretto(pa, 'scrivi-diario', idRichiesta)];
    verifica('dal database i diari non li legge e non li scrive nessuno, né l\'esterno né l\'amministratore: passano solo dal servizio', dalDatabase.every(x => x === 'permission-denied') && (await diari())[0].giro === 1, dalDatabase);

    // il cliente, con la pagina ancora aperta: aggiorna e risponde di nuovo
    await pl.click('#btnAggiorna');
    await quantiInPagina(pl, 3);
    inPagina = await messaggiPagina(pl);
    const tuttaLaPagina = await pl.content();
    verifica('il cliente aggiorna la pagina e trova il messaggio nuovo, firmato "Sara Consulente"', inPagina.length === 3 && inPagina[2].da === 'studio' && inPagina[2].chi === 'Sara Consulente' && inPagina[2].testo === SECONDO
        && /È arrivato un nuovo messaggio/.test(await pl.textContent('#esito')), [inPagina.map(x => x.chi), await pl.textContent('#esito')]);
    verifica('...la società e l\'indirizzo del collaboratore, e gli indirizzi dello studio, sulla pagina non ci sono', !/Consulenti Associati|consulenti\.example|@studio\.it/.test(tuttaLaPagina));
    posta.length = 0;
    await pl.fill('#testo', 'Grazie, aspetto vostre notizie.');
    await pl.click('#btnInvia');
    await quantiInPagina(pl, 4);
    await finche(async () => posta.length >= 2, 8000);
    verifica('risponde ancora: la mail parte a chi ha scritto nel diario, l\'amministratore e l\'esterno, ciascuno con la sua (gli indirizzi non girano)', posta.length === 2 && posta.map(aChi).sort().join() === ['admin@studio.it', SARA].sort().join()
        && posta.every(m => [].concat(m.to || []).length === 1 && !m.cc && !m.bcc && /risposta nel diario$/.test(String(m.subject)) && /Grazie, aspetto vostre notizie\./.test(String(m.html))), posta.map(m => [m.to, m.cc, m.bcc, m.subject]));
    verifica('...e non alla collega, che il diario l\'ha solo letto', !posta.some(m => aChi(m).includes('anna@studio.it')));

    // una richiesta riservata la segue solo chi l'ha riservata: anche il diario
    await chiama('radar-bandi', 'admin@studio.it', { azione: 'diario', id: idRichiesta });      // l'amministratore ha letto: il prossimo avviso non e' "di troppo"
    await chiama('radar-bandi', 'admin@studio.it', { azione: 'riserva', id: idRichiesta, riservata: true });
    const riservato = [(await chiama('radar-bandi', SARA, { azione: 'diario', id: idRichiesta })).http, (await chiama('radar-bandi', SARA, { azione: 'diario-scrivi', id: idRichiesta, testo: 'Ci sono anch\'io' })).http,
        (await chiama('radar-bandi', SARA, { azione: 'diario-avvisa', id: idRichiesta })).http, (await chiama('radar-bandi', 'anna@studio.it', { azione: 'diario', id: idRichiesta })).http];
    verifica('riservata la richiesta, l\'esterno e la collega il diario non lo aprono più e non ci scrivono', riservato.join() === '404,404,404,404' && (await diari())[0].messaggi.length === 4, riservato);
    posta.length = 0;
    r = await dallaPagina({ azione: 'scrivi', r: idRichiesta, t: linkDiario.split('&t=')[1], testo: 'Una cosa ancora: il capannone è in affitto.', eco: 'contrassegno-di-prova-1' });
    await finche(async () => posta.length >= 1, 8000);
    verifica('...e la risposta del cliente arriva per email solo a chi l\'ha riservata, non all\'esterno che pure aveva scritto', r.http === 200 && r.ok === true && posta.length === 1 && aChi(posta[0]) === 'admin@studio.it', posta.map(m => [aChi(m), m.subject]));
    r = await dallaPagina({ azione: 'scrivi', r: idRichiesta, t: linkDiario.split('&t=')[1], testo: 'Una cosa ancora: il capannone è in affitto.', eco: 'contrassegno-di-prova-1' });
    verifica('lo stesso messaggio spedito due volte (la risposta del servizio si era persa) nel diario resta una volta sola', r.http === 200 && r.diario.messaggi.length === 5 && (await diari())[0].messaggi.length === 5 && posta.length === 1, [r.http, (await diari())[0].messaggi.length]);
    await chiama('radar-bandi', 'admin@studio.it', { azione: 'riserva', id: idRichiesta, riservata: false });
    r = await chiama('radar-bandi', SARA, { azione: 'diario', id: idRichiesta });
    verifica('condivisa di nuovo, l\'esterno riapre il diario e trova tutto', r.http === 200 && r.diario.messaggi.length === 5, { http: r.http });

    // il collegamento: uno sbagliato non apre, e non dice perche'
    const sbagliati = [await dallaPagina({ azione: 'leggi', r: idRichiesta, t: 'A'.repeat(40) }), await dallaPagina({ azione: 'leggi', r: 'richiesta-che-non-esiste-0001', t: linkDiario.split('&t=')[1] }),
        await dallaPagina({ azione: 'scrivi', r: idRichiesta, t: 'A'.repeat(40), testo: 'Entro lo stesso' }), await dallaPagina({ azione: 'leggi', r: idRichiesta })];
    verifica('una firma sbagliata, una richiesta che non esiste, una firma mancante: la stessa risposta, senza messaggi', sbagliati.every(x => x.http === 403 && x.motivo === 'collegamento' && !x.diario) && new Set(sbagliati.map(x => x.msg)).size === 1
        && (await diari())[0].messaggi.length === 5, sbagliati.map(x => [x.http, x.motivo]));
    // l'amministratore lo rigenera: quello spedito finora non apre piu'
    await pa.click('#rd-diario-aggiorna');
    await quantiInArea(pa, 5);
    posta.length = 0;
    await viaGliAvvisi(pa);
    await pa.click('#rd-diario-rigenera');
    await pa.waitForSelector('#nlc-si', { timeout: 10000 });
    const testoConferma = await pa.textContent('.modale');
    await pa.click('#nlc-si');
    avvDiario = await messaggio(pa, 'Collegamento rigenerato');
    await quantiInArea(pa, 5);
    verifica('l\'amministratore rigenera il collegamento, dopo una conferma che spiega che cosa succede; non parte nessuna mail', /smettono di funzionare/.test(testoConferma) && /Non parte nessuna mail/.test(testoConferma) && /Collegamento rigenerato/.test(avvDiario)
        && (await diari())[0].giro === 2 && (await diari())[0].giroDa === 'admin@studio.it' && (await diari())[0].messaggi.length === 5 && posta.length === 0, [avvDiario, (await diari())[0].giro, posta.length]);
    await pl.click('#btnAggiorna');
    const nonPiuValido = await pl.waitForFunction(() => /non è più valido/.test((document.getElementById('titolo') || {}).textContent || ''), null, { timeout: 15000 }).then(() => true, () => false);
    verifica('il cliente, con il collegamento vecchio, non vede più i messaggi: la pagina gli offre di farsene mandare uno nuovo', nonPiuValido && !(await pl.isVisible('#messaggi')) && !(await pl.isVisible('#rispondi')) && await pl.locator('#btnCollegamento').count() === 1, await pl.textContent('#titolo'));
    await scatto(pl, 'diario-cliente-non-valido');
    await pl.click('#btnCollegamento');
    await pl.waitForFunction(() => /Controlla la posta/.test((document.getElementById('titolo') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => { });
    await finche(async () => posta.length >= 1, 8000);
    const linkNuovo = collegamentoDiario(posta[0]);
    verifica('lo chiede dalla pagina: il collegamento nuovo parte all\'indirizzo della richiesta, e solo lì', /Controlla la posta/.test(await pl.textContent('#titolo')) && posta.length === 1 && aChi(posta[0]) === CLIENTE
        && /^Radar Bandi: il collegamento al tuo diario/.test(String(posta[0].subject)) && !!linkNuovo && linkNuovo !== linkDiario && linkNuovo.startsWith(SITO_VERO + '/bandi/radar/diario/?r=' + idRichiesta + '&t='), posta.map(m => [aChi(m), m.subject]));
    r = await dallaPagina({ azione: 'collegamento', r: idRichiesta });
    const aCaso = await dallaPagina({ azione: 'collegamento', r: 'richiesta-che-non-esiste-0001' });
    verifica('...chiederlo di nuovo subito, o per una richiesta che non esiste, dà la stessa risposta gentile e non fa partire altro', r.http === 200 && r.ok === true && aCaso.http === 200 && aCaso.ok === true
        && JSON.stringify(r) === JSON.stringify(aCaso) && posta.length === 1, [r, aCaso, posta.length]);
    await pl.goto(inLocale(linkNuovo));
    await quantiInPagina(pl, 5);
    verifica('con il collegamento nuovo il cliente rientra e ritrova tutti i messaggi', (await messaggiPagina(pl)).length === 5 && await pl.isVisible('#rispondi'));
    await viaGliAvvisi(pa);
    await pa.click('#rd-diario-avvisa');
    avvDiario = await messaggio(pa, 'aspetta un paio di minuti');
    verifica('"Rimanda l\'avviso" subito dopo una mail appena partita: il servizio non la rimanda, e l\'area lo dice', /aspetta un paio di minuti/.test(avvDiario) && posta.length === 1, [avvDiario, posta.length]);
    await ctxLucia.close();

    // l'esterno esce di scena: tolto, il diario non lo apre piu'
    await chiama('radar-bandi', 'admin@studio.it', { azione: 'esterno-elimina', email: SARA });
    r = await chiama('radar-bandi', SARA, { azione: 'diario', id: idRichiesta });
    verifica('tolto dagli esterni, il collaboratore il diario non lo apre più; i suoi messaggi restano', r.http === 403 && (await diari())[0].messaggi.filter(m => m.autore === SARA).length === 1 && (await esterni()).length === 0, r);
    await ctxSara.close();
    await pa.click('#rd-diario-chiudi');

    console.log('\n== 9. L\'amministratore vede il lavoro di tutti e poi elimina ==');
    await pa.keyboard.press('Escape');
    await apriRadar(pa);
    await pa.click('#rd-aggiorna');
    await pa.waitForFunction(() => Array.from(document.querySelectorAll('.rd-kpi .kpi .valore')).map(x => x.textContent.trim()).join(',') === '0,0,0,1', null, { timeout: 15000 }).catch(() => { });
    verifica('l\'amministratore vede il lavoro della collega e dell\'esterno: la richiesta è evasa', (await pa.$$eval('.rd-kpi .kpi .valore', n => n.map(x => x.textContent.trim()))).join(',') === '0,0,0,1');
    await pa.click('#rd-tab tbody tr.rd-riga');
    await pa.waitForSelector('.rd-scheda', { timeout: 10000 });
    verifica('quattro passaggi nella storia, dal sito alla chiusura, ciascuno con chi l\'ha fatto', (await richieste())[0].stato === 'evasa' && (await richieste())[0].storia.map(x => x.stato).join(' > ') === 'nuova > presa-in-carico > in-monitoraggio > evasa'
        && (await richieste())[0].storia.map(x => x.da).join(' > ') === 'sito > admin@studio.it > anna@studio.it > ' + MARCO, (await richieste())[0].storia);
    const storiaFinale = await pa.textContent('.rd-scheda');
    verifica('...e nella scheda si leggono tutti e quattro (dell\'esterno, ormai tolto, resta l\'indirizzo)', [/ricevuta dal sito/, /admin@studio\.it/, /anna@studio\.it/, /marco@consulenti\.example/].every(x => x.test(storiaFinale)), storiaFinale.slice(-400));
    await pa.click('#rd-elimina');
    await pa.waitForSelector('#nlc-si', { timeout: 10000 });
    await pa.click('#nlc-si');
    verifica('l\'amministratore elimina la richiesta, dopo la conferma: in archivio non c\'è più', await finche(async () => (await richieste()).length === 0, 10000), (await richieste()).length);
    r = await dallaPagina({ azione: 'leggi', r: idRichiesta, t: linkNuovo.split('&t=')[1] });
    verifica('...e con lei se ne va il diario: in archivio non resta, e il collegamento del cliente non apre più niente', (await diari()).length === 0 && r.http === 403 && r.motivo === 'collegamento' && !r.diario, [(await diari()).length, r.http]);
    await ctxAdmin.close();

    console.log('\n== 10. I freni del servizio ==');
    const buona = (email, piu) => Object.assign({
        azione: 'bandi-radar', ambiti: ['digitale'], importo: 'fino-50', tempi: 'oltre-12', regione: 'lazio', dimensione: 'micro', settore: 'Servizi', note: 'Gestionale nuovo.',
        ricavi: 'fino-100', polizza: 'non-so',
        nome: 'Paolo', cognome: 'Neri', azienda: 'Neri Servizi Srl', ruolo: '', email: email, telefono: '', contatto: 'email', privacy: true, newsletter: false,
        origine: 'radar', captcha: GETTONE, sito: '', ms: 9000
    }, piu || {});
    posta.length = 0;
    r = await daFuori(buona('robot@esempio.example', { sito: 'http://spam.example' }), '198.51.100.1');
    verifica('campo nascosto pieno (un robot): risposta gentile, niente in archivio e nessuna mail', r.http === 200 && r.ok === true && (await richieste()).length === 0 && posta.length === 0, r);
    r = await daFuori(buona('fretta@esempio.example', { ms: 400 }), '198.51.100.2');
    verifica('modulo spedito in meno di tre secondi: respinto', r.http === 400 && (await richieste()).length === 0, r);
    r = await daFuori(buona('falso@esempio.example', { captcha: 'gettone-inventato' }), '198.51.100.3');
    verifica('gettone "non sono un robot" sbagliato: respinto', r.http === 400 && r.captchaKo === true && (await richieste()).length === 0, r);
    r = await daFuori(buona('senza@esempio.example', { captcha: '' }), '198.51.100.4');
    verifica('gettone mancante: respinto', r.http === 400 && r.captchaKo === true && (await richieste()).length === 0, r);
    r = await daFuori(buona('consenso@esempio.example', { privacy: false }), '198.51.100.5');
    verifica('senza consenso: respinto, con l\'errore sul campo', r.http === 400 && r.campo === 'privacy' && (await richieste()).length === 0, r);
    r = await daFuori(buona('scelte@esempio.example', { importo: 'un-miliardo' }), '198.51.100.6');
    verifica('una risposta che non è fra quelle del questionario: respinta', r.http === 400 && r.campo === 'importo' && (await richieste()).length === 0, r);
    r = await daFuori(buona('impresa@esempio.example', { ricavi: '' }), '198.51.100.7');
    verifica('senza i ricavi: respinto, con l\'errore sul campo', r.http === 400 && r.campo === 'ricavi' && (await richieste()).length === 0, r);
    r = await daFuori(buona('impresa@esempio.example', { polizza: '' }), '198.51.100.8');
    verifica('senza la risposta sulla polizza catastrofale: respinto', r.http === 400 && r.campo === 'polizza' && (await richieste()).length === 0, r);
    r = await daFuori(buona('impresa@esempio.example', { piva: '12345678901' }), '198.51.100.9');
    verifica('partita IVA con la cifra di controllo sbagliata: respinta', r.http === 400 && r.campo === 'piva' && (await richieste()).length === 0, r);
    const esiti = [];
    for (let i = 0; i < 4; i++) esiti.push((await daFuori(buona('insistente@esempio.example', { note: 'Richiesta numero ' + (i + 1) }), '198.51.100.' + (20 + i))).http);
    verifica('lo stesso indirizzo: tre richieste al giorno, la quarta è fermata', esiti.join(',') === '200,200,200,429' && (await richieste()).length === 3, esiti);
    verifica('...e senza newsletter richiesta partono solo avviso e ricevuta', posta.length === 6 && !posta.some(m => /^Conferma l'iscrizione/.test(String(m.subject))), posta.map(m => m.subject));
    verifica('...con gli avvisi che vanno tutti e solo a chi smista: le richieste restano da smistare', posta.filter(m => /^Radar Bandi - /.test(String(m.subject))).every(m => aChi(m) === SMISTA) && !posta.some(m => DESTINATARI.some(d => aChi(m).includes(d)))
        && (await richieste()).every(x => x.daSmistare === true && x.altriAvvisati === false), posta.map(m => [aChi(m), m.subject]));
    verifica('...e non resta nessun consenso alla newsletter, né un iscritto in più', (await richieste()).every(x => x.newsletter === false && !x.consensoNewsletter)
        && (await db.collection('bandiNewsletter').get()).size === 1, (await richieste()).map(x => [x.newsletter, x.consensoNewsletter]));
    const raffica = [];
    for (let i = 0; i < 12; i++) raffica.push((await daFuori(buona('raffica' + i + '@esempio.example', { privacy: false }), '198.51.100.99')).http);
    verifica('troppe richieste ravvicinate dalla stessa rete: il servizio frena', raffica.includes(429) && raffica[0] === 400, raffica);

    verifica('nessun errore JavaScript nelle pagine', errori.length === 0, errori.slice(0, 5));
    await browser.close(); srvSito.close(); srvServizio.close();
    console.log('\nprova completa: ' + passate + ' verifiche passate' + (fallite ? ', ' + fallite + ' FALLITE' : ''));
    process.exit(fallite ? 1 : 0);
})().catch(e => { console.error('ERRORE', (e && e.stack) || e); process.exit(1); });
