/* ============================================================
   RADAR BANDI - IL DIARIO DEI MESSAGGI con chi ha mandato la richiesta
   ------------------------------------------------------------
   Per ogni richiesta del Radar Bandi (lib/radar-bandi.js) chi la segue
   puo' aprire un diario: una conversazione scritta con la persona che
   l'ha mandata, che resta agli atti accanto alla richiesta.

   CHI SCRIVE DALLO STUDIO. Chiunque VEDA la richiesta nell'area
   riservata (la stessa regola dell'elenco, R.visibile): chi smista
   finche' e' da smistare o riservata a lui; se e' condivisa, gli
   amministratori, gli utenti abilitati e i collaboratori esterni.
   Ogni messaggio porta il nome e l'indirizzo di chi l'ha scritto
   (quello con cui e' entrato: un collaboratore firma con il suo nome,
   non con quello dell'utente a nome del quale lavora).

   CHI HA MANDATO LA RICHIESTA NON HA UN ACCESSO. Entra da un
   COLLEGAMENTO PERSONALE che gli arriva per email:
       /bandi/radar/diario/?r=<richiesta>&t=<firma>
   La firma (lib/newsletter.js, firmaRadarDiario) lega l'identificativo
   della richiesta al GIRO del collegamento, un numero scritto sul
   diario: non scade, ma dall'area riservata lo si puo' rigenerare, e
   da quel momento i collegamenti spediti prima non aprono piu' niente.
   Chi ha il collegamento legge i messaggi e risponde: per questo la
   mail dice di non inoltrarla. Dalla pagina si puo' chiedere di
   riceverlo di nuovo: parte solo all'indirizzo scritto sulla
   richiesta, poche volte al giorno, e la risposta e' sempre la stessa
   (non dice se la richiesta esiste).

   LE MAIL. Sono due avvisi, mai il veicolo della conversazione:
     AL CLIENTE   "hai una nuova comunicazione", con il pulsante che
                  apre il diario. Il TESTO del messaggio NON c'e': si
                  legge solo dalla pagina. Cosi' un indirizzo scritto
                  male o una mail inoltrata non portano in giro quello
                  che lo studio ha scritto;
     ALLO STUDIO  "il cliente ha risposto", con il testo della
                  risposta, a chi ha scritto in quel diario e vede
                  ancora la richiesta (ciascuno con una mail sua: gli
                  indirizzi non girano). Se non c'e' piu' nessuno, a
                  chi smista le richieste.
   Per non riempire le caselle, a ciascun lato non parte un secondo
   avviso se il primo e' di meno di dieci minuti fa e nel frattempo
   non ha aperto il diario: i messaggi li trova tutti insieme.

   L'ORDINE CONTA, come per le richieste: prima si scrive il messaggio
   in archivio, poi si spedisce l'avviso. Se la posta non parte il
   messaggio c'e' lo stesso: resta segnato che l'avviso manca
   (`clienteDaAvvisare`, `studioDaAvvisare`), lo si puo' rimandare a
   mano dall'area riservata e lo ritenta il lavoro programmato del
   mattino (api/radar-riscontri.js -> ritenta), per qualche giorno.

   L'ARCHIVIO. Collezione `radarDiari`, UN documento per richiesta, con
   lo stesso identificativo: lo legge e lo scrive solo il servizio (le
   regole di Firestore non lo aprono a nessuno). Dentro:
     messaggi[]   { id, quando, da: 'studio' | 'cliente', autore
                    (l'indirizzo, solo per lo studio), nome, testo, eco }
     giro         il numero del collegamento personale
     lettoCliente quando il cliente ha aperto la pagina l'ultima volta
                  con qualcosa di nuovo da leggere
     letture[]    { chi, quando }: fin dove ha letto ciascuno dello studio
     avvisi       avvisoCliente, clienteDaAvvisare, avvisoStudio,
                  studioDaAvvisare, daRitentare, tentativi
     freni        risposte { giorno, quante }, collegamenti { giorno,
                  quante, ultimo }
   Ogni scrittura e' una transazione che legge e riscrive il documento
   intero insieme alla SINTESI sulla richiesta (campo `diario` di
   `radarBandi`: quanti messaggi, l'ultimo, le letture), che serve
   all'elenco dell'area riservata. Un diario ha un tetto (messaggi e
   peso): e' una conversazione con un'impresa, non un archivio.

   LO STESSO MESSAGGIO DUE VOLTE. Chi scrive manda con il messaggio un
   contrassegno (`eco`) scelto dalla pagina: se la risposta del
   servizio si perde e la pagina riprova, il servizio riconosce il
   contrassegno e non scrive il messaggio una seconda volta.
   ============================================================ */
'use strict';

const crypto = require('crypto');
const { avvolgi, senzaTrattiniLunghi } = require('./mail-layout');
const { indirizzoValido } = require('./domande-sito');
const R = require('./radar-bandi');
const N = require('./newsletter');

const COLL = R.COLL_DIARI;
const PAGINA = R.PAGINA + 'diario/';
const MAX_TESTO = 3000;
const MAX_MESSAGGI = 120;
// il tetto di un documento di Firestore e' 1 MiB: il diario si ferma molto prima
const MAX_BYTE = 600000;
const MAX_RISPOSTE_AL_GIORNO = 30;        // del cliente, per diario
const MAX_COLLEGAMENTI_AL_GIORNO = 3;     // "mandami di nuovo il collegamento", per diario
const PAUSA_COLLEGAMENTO_MS = 10 * 60 * 1000;
const PAUSA_AVVISO_MS = 10 * 60 * 1000;   // fra due avvisi allo stesso lato, se intanto non ha letto
const PAUSA_A_MANO_MS = 2 * 60 * 1000;    // "Rimanda l'avviso"
const MAX_TENTATIVI = 9;                  // del lavoro programmato (tre giri ogni mattina), per un avviso che non parte
const MAX_DESTINATARI = 10;
const MAX_LETTURE = 60;
const MAX_DA_RITENTARE = 40;

const ko = (stato, msg, altro) => ({ stato: stato, corpo: Object.assign({ ok: false, msg: msg }, altro || {}) });
const NON_TROVATA = () => ko(404, 'Richiesta non trovata: forse è stata cancellata.');
/* Al cliente la risposta e' una sola, qualunque cosa non vada con il
   collegamento (firma sbagliata, collegamento rigenerato, richiesta
   cancellata, diario mai aperto): non si lascia capire quale. */
const COLLEGAMENTO_KO = () => ({ stato: 403, corpo: { ok: false, motivo: 'collegamento', msg: 'Questo collegamento non è più valido.' } });

function indirizzo(v) { return String(v == null ? '' : v).trim().toLowerCase().slice(0, 200); }
/* Il nome con cui lo studio firma un messaggio: lo legge il cliente. Solo
   quello che sembra un nome di persona (lettere, spazi, apostrofi, punti e
   trattini); qualunque altra cosa cade, e il messaggio resta firmato
   "Radar Bandi". */
function nomeFirma(nome) {
    const n = String(nome == null ? '' : nome).replace(/\s+/g, ' ').trim();
    return n.length <= 60 && /^[\p{L}][\p{L}'. -]*$/u.test(n) ? n : '';
}
function contrassegno(v) {
    const s = String(v == null ? '' : v);
    return /^[A-Za-z0-9_-]{8,40}$/.test(s) ? s : '';
}
function gettoneValido(t) { return /^[A-Za-z0-9_-]{20,64}$/.test(String(t == null ? '' : t)); }
function persona(v) { return ((v && v.nome ? String(v.nome) : '') + ' ' + (v && v.cognome ? String(v.cognome) : '')).trim(); }
function idMessaggio(ora) { return 'm' + Number(ora).toString(36) + crypto.randomBytes(4).toString('hex'); }

/* Il diario com'e' in archivio, con ogni campo al suo posto: quello che si
   legge puo' essere di una versione precedente, o mancare di qualcosa. */
function normalizza(x) {
    x = x || {};
    const messaggi = (Array.isArray(x.messaggi) ? x.messaggi : []).filter(m => m && typeof m.testo === 'string').map(m => ({
        id: String(m.id || ''), quando: Number(m.quando) || 0, da: m.da === 'cliente' ? 'cliente' : 'studio',
        autore: indirizzo(m.autore), nome: String(m.nome || ''), testo: String(m.testo), eco: String(m.eco || '')
    }));
    const letture = (Array.isArray(x.letture) ? x.letture : []).filter(l => l && l.chi).map(l => ({ chi: indirizzo(l.chi), quando: Number(l.quando) || 0 }));
    const conta = c => ({ giorno: String((c && c.giorno) || ''), quante: Number(c && c.quante) || 0, ultimo: Number(c && c.ultimo) || 0 });
    return {
        richiesta: String(x.richiesta || ''), aperto: Number(x.aperto) || 0, apertoDa: indirizzo(x.apertoDa),
        giro: Number(x.giro) > 0 ? Math.floor(Number(x.giro)) : 1, giroDal: Number(x.giroDal) || 0, giroDa: indirizzo(x.giroDa),
        messaggi: messaggi, lettoCliente: Number(x.lettoCliente) || 0, letture: letture,
        avvisoCliente: Number(x.avvisoCliente) || 0, clienteDaAvvisare: x.clienteDaAvvisare === true,
        avvisoStudio: Number(x.avvisoStudio) || 0, studioDaAvvisare: x.studioDaAvvisare === true,
        daRitentare: x.daRitentare === true, tentativi: Number(x.tentativi) || 0,
        risposte: conta(x.risposte), collegamenti: conta(x.collegamenti)
    };
}
function nuovo(id, ora, chi) {
    return normalizza({ richiesta: String(id), aperto: ora, apertoDa: chi, giro: 1, giroDal: ora, giroDa: chi });
}
const ultimoDi = (d, lato) => d.messaggi.reduce((t, m) => (m.da === lato && m.quando > t ? m.quando : t), 0);
const letturaDi = (d, chi) => (d.letture.find(l => l.chi === chi) || { quando: 0 }).quando;
function segnaLettura(letture, chi, quando) {
    const altre = letture.filter(l => l.chi !== chi);
    // le piu' vecchie cadono: chi non apre il diario da mesi lo ritrova "da leggere", che e' vero
    return altre.concat([{ chi: chi, quando: quando }]).sort((a, b) => a.quando - b.quando).slice(-MAX_LETTURE);
}
/* La sintesi che resta sulla richiesta (campo `diario` di radarBandi): la
   legge l'elenco dell'area riservata (R.perArea), che i messaggi non li carica. */
function sintesi(d) {
    const ultimo = d.messaggi[d.messaggi.length - 1] || null;
    return {
        messaggi: d.messaggi.length, ultimo: ultimo ? ultimo.quando : 0, ultimoDa: ultimo ? ultimo.da : '',
        ultimoCliente: ultimoDi(d, 'cliente'), letture: d.letture
    };
}
// c'e' ancora posto per un messaggio con questo testo?
function pieno(d, testo) {
    if (d.messaggi.length >= MAX_MESSAGGI) return true;
    return Buffer.byteLength(JSON.stringify(d.messaggi), 'utf8') + Buffer.byteLength(String(testo || ''), 'utf8') + 400 > MAX_BYTE;
}
function collegamento(id, giro) {
    return PAGINA + '?r=' + encodeURIComponent(String(id)) + '&t=' + N.firmaRadarDiario(id, giro);
}

/* --- quello che esce --- */
/* Per chi segue la richiesta, nell'area riservata. Il collegamento personale
   NON c'e': e' del cliente, e chi lo ha puo' scrivere al posto suo. */
function perStaff(d) {
    if (!d) {
        return {
            aperto: false, apertoIl: 0, apertoDa: '', messaggi: [], lettoCliente: 0, avvisoCliente: 0, clienteDaAvvisare: false,
            collegamentoDal: 0, collegamentoRigenerato: false, massimo: MAX_TESTO, pieno: false
        };
    }
    return {
        aperto: d.messaggi.length > 0, apertoIl: d.aperto, apertoDa: d.apertoDa,
        messaggi: d.messaggi.map(m => ({ id: m.id, quando: m.quando, da: m.da, autore: m.autore, nome: m.nome, testo: m.testo })),
        lettoCliente: d.lettoCliente, avvisoCliente: d.avvisoCliente, clienteDaAvvisare: d.clienteDaAvvisare,
        collegamentoDal: d.giroDal || d.aperto, collegamentoRigenerato: d.giro > 1,
        massimo: MAX_TESTO, pieno: pieno(d, '')
    };
}
/* Per chi ha mandato la richiesta, sulla pagina del diario: i messaggi, e
   della richiesta quel tanto che serve a riconoscerla (la data, l'impresa,
   gli ambiti scelti dall'elenco). Dello studio si legge il nome di chi
   scrive, non l'indirizzo. */
function perCliente(d, v) {
    return {
        richiesta: { quando: Number(v.quando) || 0, azienda: String(v.azienda || ''), ambiti: R.etichette(v).ambiti, nome: R.nomeDaSalutare(v.nome) },
        messaggi: d.messaggi.map(m => ({ id: m.id, quando: m.quando, da: m.da, nome: m.da === 'studio' ? m.nome : '', testo: m.testo })),
        massimo: MAX_TESTO, pieno: pieno(d, '')
    };
}

/* --- le mail --- */
function pulsante(href, etichetta) {
    return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 18px;"><tr>'
        + '<td style="background-color:#164068;border-radius:6px;">'
        + '<a href="' + R.esc(href) + '" style="display:inline-block;padding:12px 22px;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:bold;color:#ffffff;text-decoration:none;">' + R.esc(etichetta) + '</a>'
        + '</td></tr></table>';
}
const P = t => '<p style="margin:0 0 14px;text-align:left;">' + t + '</p>';
const PICCOLO = t => '<p style="margin:0 0 8px;font-size:13px;color:#475569;text-align:left;">' + t + '</p>';
/* L'avviso al cliente. opz.motivo: 'messaggio' (c'e' un messaggio nuovo)
   oppure 'collegamento' (ha chiesto lui di riceverlo di nuovo). Dentro non
   c'e' il testo di nessun messaggio; della richiesta solo la data e gli
   ambiti scelti dall'elenco, che sono testi nostri. */
function mailCliente(id, v, d, opz) {
    opz = opz || {};
    const chiesto = opz.motivo === 'collegamento';
    const nome = R.nomeDaSalutare(v.nome);
    const link = collegamento(id, d.giro);
    const ambiti = R.etichette(v).ambiti;
    const quale = 'la richiesta che hai inviato a Radar Bandi' + (Number(v.quando) ? ' il ' + R.quandoLeggibile(v.quando).slice(0, 10) : '')
        + (ambiti.length ? ' (' + ambiti[0] + (ambiti.length > 1 ? ' e altro' : '') + ')' : '');
    const ultimo = d.messaggi.filter(m => m.da === 'studio').slice(-1)[0];
    const autore = !chiesto && ultimo ? nomeFirma(ultimo.nome) : '';
    const apertura = chiesto
        ? 'hai chiesto di ricevere di nuovo il collegamento al diario delle comunicazioni sul' + quale + '. Eccolo.'
        : 'c\'è una nuova comunicazione per te a proposito del' + quale + '.' + (autore ? ' Te l\'ha scritta ' + autore + '.' : '');
    const comeFunziona = 'Il collegamento è personale: apre direttamente la pagina con i messaggi, senza nome utente e senza password, e da lì puoi rispondere. '
        + 'Non inoltrare questa mail: chi ha il collegamento può leggere i messaggi e rispondere al posto tuo.';
    const perRispondere = 'Per rispondere usa la pagina: le risposte a questa mail non finiscono nel diario.';
    const nonChiesto = 'Se non l\'hai chiesto tu, puoi ignorare questa mail.';
    const html = '<div style="margin:0 0 6px;font-size:11px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;color:#2A5A85;text-align:left;">Radar Bandi · Next Generation Business</div>'
        + '<h1 style="margin:0 0 14px;font-family:Arial,Helvetica,sans-serif;font-size:22px;line-height:1.25;color:#0A2844;text-align:left;">'
        + (chiesto ? 'Il collegamento al tuo diario' : 'Hai una nuova comunicazione') + '</h1>'
        + P('Buongiorno' + (nome ? ' ' + R.esc(nome) : '') + ',<br>' + R.esc(apertura))
        + pulsante(link, chiesto ? 'Apri il diario' : 'Leggi e rispondi')
        + P(R.esc(comeFunziona))
        + PICCOLO('Se il pulsante non funziona, copia questo indirizzo nel browser:<br><a href="' + R.esc(link) + '" style="color:#164068;word-break:break-all;">' + R.esc(link) + '</a>')
        + PICCOLO(R.esc(chiesto ? nonChiesto : perRispondere));
    const testo = [
        chiesto ? 'IL COLLEGAMENTO AL TUO DIARIO' : 'HAI UNA NUOVA COMUNICAZIONE',
        'Buongiorno' + (nome ? ' ' + nome : '') + ',\n' + apertura,
        (chiesto ? 'Apri il diario' : 'Leggi e rispondi') + ':\n' + link,
        comeFunziona,
        chiesto ? nonChiesto : perRispondere
    ].join('\n\n');
    return {
        oggetto: chiesto ? 'Radar Bandi: il collegamento al tuo diario - Next Generation Business' : 'Radar Bandi: hai una nuova comunicazione - Next Generation Business',
        html: avvolgi(html), testo: senzaTrattiniLunghi(testo)
    };
}
/* L'avviso a chi segue la richiesta: il cliente ha risposto. Qui il testo
   c'e' (le risposte arrivate dopo l'ultimo messaggio dello studio): chi lo
   riceve la richiesta la vede gia', e cosi' sa subito di che cosa si tratta. */
function mailStudio(id, v, d) {
    const chi = persona(v) || 'Il cliente';
    const dopo = d.messaggi.map((m, i) => (m.da === 'studio' ? i : -1)).reduce((a, b) => Math.max(a, b), -1);
    const risposte = d.messaggi.slice(dopo + 1).filter(m => m.da === 'cliente').slice(-5);
    const taglia = t => (t.length > 1500 ? t.slice(0, 1500) + ' [...]' : t);
    const intro = chi + (v.azienda ? ' (' + v.azienda + ')' : '') + ' ha risposto nel diario dei messaggi del Radar Bandi.';
    const comeRispondere = 'Per rispondere apri la richiesta nell\'area riservata, sezione Radar Bandi, e scrivi nel diario: il cliente riceve l\'avviso per email e la risposta resta agli atti.';
    const fuori = indirizzoValido(v.email) ? 'Rispondendo a questa mail, invece, scrivi direttamente a ' + v.email + ', fuori dal diario.' : '';
    const html = '<div style="margin:0 0 6px;font-size:11px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;color:#2A5A85;text-align:left;">Radar Bandi · risposta nel diario</div>'
        + P(R.esc(intro))
        + risposte.map(m => '<div style="margin:0 0 12px;padding:10px 14px;background-color:#f0f4f8;border-left:3px solid #2A5A85;text-align:left;">'
            + '<div style="margin:0 0 4px;font-size:12px;color:#475569;">' + R.esc(R.quandoLeggibile(m.quando)) + '</div>'
            + R.esc(taglia(m.testo)).split('\n').join('<br>') + '</div>').join('')
        + pulsante(R.AREA, 'Apri il Radar Bandi')
        + PICCOLO(R.esc(comeRispondere))
        + (fuori ? PICCOLO(R.esc(fuori)) : '');
    const testo = ['RADAR BANDI - risposta nel diario', intro]
        .concat(risposte.map(m => R.quandoLeggibile(m.quando) + '\n' + taglia(m.testo)))
        .concat([comeRispondere + (fuori ? ' ' + fuori : ''), 'Area riservata, sezione Radar Bandi: ' + R.AREA]).join('\n\n');
    return {
        oggetto: senzaTrattiniLunghi('Radar Bandi - ' + (v.azienda || chi) + ': risposta nel diario').replace(/[\r\n]+/g, ' ').slice(0, 250),
        html: avvolgi(html), testo: senzaTrattiniLunghi(testo)
    };
}

/* --- lo stato degli avvisi ---
   Scrive sul diario com'e' andato un avviso. `patch` tocca solo i campi degli
   avvisi; il documento si rilegge dentro la transazione, cosi' un messaggio
   arrivato nel frattempo non si perde. opz.ritentato: il tentativo l'ha fatto
   il lavoro programmato, che dopo MAX_TENTATIVI a vuoto smette di riprovare
   (l'avviso resta segnato come mancante, e si puo' rimandare a mano). */
async function segna(db, rifD, patch, opz) {
    try {
        await db.runTransaction(async tx => {
            const s = await tx.get(rifD);
            if (!s.exists) return;
            const d = Object.assign(normalizza(s.data()), patch);
            const manca = d.clienteDaAvvisare || d.studioDaAvvisare;
            const fallito = patch.clienteDaAvvisare === true || patch.studioDaAvvisare === true;
            if (!manca) d.tentativi = 0;
            else if (opz && opz.ritentato) { if (fallito) d.tentativi += 1; }
            else if (fallito) d.tentativi = 0;
            d.daRitentare = manca && d.tentativi < MAX_TENTATIVI;
            tx.set(rifD, d);
        });
    } catch (e) {
        console.error('Radar bandi, diario: stato dell\'avviso non scritto:', R.motivo(e));
    }
}
/* L'avviso al cliente. Risponde 'fatto', 'gia-avvisato' (ne ha uno di pochi
   minuti fa e non ha ancora aperto il diario), 'senza-indirizzo' oppure
   'non-partito' (resta segnato, e si riprova).
   opz: { forza: salta la pausa; motivo; ritentato }. */
async function avvisaIlCliente(db, rifD, id, v, d, opz) {
    opz = opz || {};
    if (!indirizzoValido(v.email)) {
        if (d.clienteDaAvvisare) await segna(db, rifD, { clienteDaAvvisare: false }, opz);
        return 'senza-indirizzo';
    }
    const ora = Date.now();
    if (!opz.forza && !d.clienteDaAvvisare && d.avvisoCliente && d.lettoCliente < d.avvisoCliente && ora - d.avvisoCliente < PAUSA_AVVISO_MS) return 'gia-avvisato';
    const m = mailCliente(id, v, d, opz);
    const trans = R.trasporto();
    try {
        await trans.sendMail({
            from: R.mittente(), to: v.email,
            // chi risponde alla mail invece che dalla pagina scrive a chi smista le richieste
            replyTo: R.smistatore(),
            subject: m.oggetto, html: m.html, text: m.testo
        });
    } catch (e) {
        console.error('Radar bandi, diario: avviso al cliente non partito:', R.motivo(e));
        if (opz.motivo !== 'collegamento') await segna(db, rifD, { clienteDaAvvisare: true }, opz);
        return 'non-partito';
    } finally {
        try { trans.close(); } catch (_) { /* niente da chiudere */ }
    }
    await segna(db, rifD, { avvisoCliente: ora, clienteDaAvvisare: false }, opz);
    return 'fatto';
}
/* A chi va l'avviso di una risposta del cliente: chi ha scritto in questo
   diario, dal piu' recente, purche' la richiesta la veda ancora e abbia
   ancora accesso alla sezione. Se non resta nessuno, chi smista. */
async function destinatariStudio(db, v, d) {
    const visti = {}, out = [];
    for (const m of d.messaggi.slice().reverse()) {
        if (m.da !== 'studio' || !m.autore || visti[m.autore]) continue;
        visti[m.autore] = true;
        if (Object.keys(visti).length > MAX_DESTINATARI * 2 || out.length >= MAX_DESTINATARI) break;
        if (!indirizzoValido(m.autore) || !R.visibile(v, m.autore)) continue;
        let a;
        try { a = await N.accessoRadar(db, m.autore); }
        catch (e) { a = { ok: false }; console.warn('Radar bandi, diario: accesso di un destinatario non letto:', R.motivo(e)); }
        if (a && a.ok) out.push(m.autore);
    }
    if (!out.length) out.push(R.smistatore());
    return out;
}
/* L'avviso allo studio. Risponde 'fatto', 'gia-avvisato' oppure 'non-partito'. */
async function avvisaLoStudio(db, rifD, id, v, d, opz) {
    opz = opz || {};
    const ora = Date.now();
    const lettoDaQualcuno = d.letture.reduce((t, l) => Math.max(t, l.quando), 0);
    if (!opz.forza && !d.studioDaAvvisare && d.avvisoStudio && lettoDaQualcuno < d.avvisoStudio && ora - d.avvisoStudio < PAUSA_AVVISO_MS) return 'gia-avvisato';
    const a = await destinatariStudio(db, v, d);
    const m = mailStudio(id, v, d);
    const trans = R.trasporto();
    let partite = 0;
    for (const dest of a) {
        try {
            await trans.sendMail(Object.assign({ from: R.mittente(), to: dest, subject: m.oggetto, html: m.html, text: m.testo },
                indirizzoValido(v.email) ? { replyTo: v.email } : {}));
            partite++;
        } catch (e) {
            console.error('Radar bandi, diario: avviso di una risposta non partito:', R.motivo(e));
        }
    }
    try { trans.close(); } catch (_) { /* niente da chiudere */ }
    if (!partite) { await segna(db, rifD, { studioDaAvvisare: true }, opz); return 'non-partito'; }
    await segna(db, rifD, { avvisoStudio: ora, studioDaAvvisare: false }, opz);
    return 'fatto';
}
// il diario com'e' adesso, dopo che gli avvisi hanno scritto il loro esito
async function riletto(rifD, d) {
    try { const s = await rifD.get(); return s.exists ? normalizza(s.data()) : d; }
    catch (_) { return d; }
}

/* ============================================================
   DALL'AREA RISERVATA (api/radar-bandi.js)
   `chi`: { email: l'indirizzo con cui si e' entrati, nome: il suo nome }.
   Una richiesta che `chi` non vede risponde "non trovata", come altrove.
   ============================================================ */
/* Apre il diario di una richiesta: i messaggi e lo stato degli avvisi. Chi lo
   apre ha letto: se c'era una risposta del cliente, da adesso non e' piu' "da
   leggere" per lui (per gli altri si'). */
async function leggi(db, id, chi) {
    if (!R.idValido(id)) return ko(400, 'Richiesta non valida.');
    const io = indirizzo(chi && chi.email);
    const rifR = db.collection(R.COLL).doc(String(id)), rifD = db.collection(COLL).doc(String(id));
    const sr = await rifR.get();
    if (!sr.exists || !R.visibile(sr.data(), io)) return NON_TROVATA();
    let v = sr.data() || {};
    const sd = await rifD.get();
    let d = sd.exists ? normalizza(sd.data()) : null;
    if (d && io && ultimoDi(d, 'cliente') > letturaDi(d, io)) {
        const ora = Date.now();
        const esito = await db.runTransaction(async tx => {
            const a = await tx.get(rifR), b = await tx.get(rifD);
            if (!a.exists || !b.exists || !R.visibile(a.data(), io)) return null;
            const dd = normalizza(b.data());
            dd.letture = segnaLettura(dd.letture, io, ora);
            const s = sintesi(dd);
            tx.set(rifD, dd);
            tx.set(rifR, { diario: s }, { merge: true });
            return { v: Object.assign({}, a.data(), { diario: s }), d: dd };
        });
        if (esito) { v = esito.v; d = esito.d; }
    }
    return { stato: 200, corpo: { ok: true, diario: perStaff(d), richiesta: R.perArea(String(id), v, io) } };
}
/* Scrive un messaggio al cliente (il primo apre il diario) e lo avvisa per
   email. opz.eco: il contrassegno contro i doppioni. Nella risposta `avviso`
   dice com'e' andata la mail: 'fatto', 'gia-avvisato', 'non-partito',
   'senza-indirizzo', oppure 'doppione' (il messaggio c'era gia'). */
async function scrivi(db, id, testo, chi, opz) {
    if (!R.idValido(id)) return ko(400, 'Richiesta non valida.');
    const io = indirizzo(chi && chi.email);
    if (!indirizzoValido(io)) return ko(400, 'Utente non valido.');
    const t = R.testoLungo(testo);
    if (!t) return ko(400, 'Scrivi il messaggio.', { campo: 'testo' });
    if (t.length > MAX_TESTO) return ko(400, 'Il messaggio è troppo lungo: al massimo ' + MAX_TESTO + ' caratteri.', { campo: 'testo' });
    const firma = nomeFirma(chi && chi.nome), eco = contrassegno(opz && opz.eco);
    const rifR = db.collection(R.COLL).doc(String(id)), rifD = db.collection(COLL).doc(String(id));
    const ora = Date.now();
    const esito = await db.runTransaction(async tx => {
        const a = await tx.get(rifR), b = await tx.get(rifD);
        if (!a.exists || !R.visibile(a.data(), io)) return { manca: true };
        const v = a.data() || {};
        const d = b.exists ? normalizza(b.data()) : nuovo(id, ora, io);
        if (eco && d.messaggi.slice(-10).some(m => m.da === 'studio' && m.eco === eco)) return { v: v, d: d, doppione: true };
        if (pieno(d, t)) return { pieno: true };
        d.messaggi.push({ id: idMessaggio(ora), quando: ora, da: 'studio', autore: io, nome: firma, testo: t, eco: eco });
        // chi scrive ha letto fin qui
        d.letture = segnaLettura(d.letture, io, ora);
        const s = sintesi(d);
        tx.set(rifD, d);
        tx.set(rifR, { diario: s }, { merge: true });
        return { v: Object.assign({}, v, { diario: s }), d: d };
    });
    if (esito.manca) return NON_TROVATA();
    if (esito.pieno) return ko(409, 'Il diario è pieno: per continuare la conversazione scrivi al cliente per email.', { pieno: true });
    const avviso = esito.doppione ? 'doppione' : await avvisaIlCliente(db, rifD, String(id), esito.v, esito.d);
    const d = esito.doppione ? esito.d : await riletto(rifD, esito.d);
    return { stato: 200, corpo: { ok: true, diario: perStaff(d), richiesta: R.perArea(String(id), esito.v, io), avviso: avviso } };
}
/* "Rimanda l'avviso": la mail al cliente con il collegamento al diario, di
   nuovo e subito (non ha ricevuto la prima, l'ha persa, non era partita). */
async function avvisa(db, id, chi) {
    if (!R.idValido(id)) return ko(400, 'Richiesta non valida.');
    const io = indirizzo(chi && chi.email);
    const rifR = db.collection(R.COLL).doc(String(id)), rifD = db.collection(COLL).doc(String(id));
    const sr = await rifR.get();
    if (!sr.exists || !R.visibile(sr.data(), io)) return NON_TROVATA();
    const v = sr.data() || {};
    const sd = await rifD.get();
    const d = sd.exists ? normalizza(sd.data()) : null;
    if (!d || !d.messaggi.some(m => m.da === 'studio')) return ko(400, 'Nel diario non c\'è ancora nessun messaggio: scrivine uno, e l\'avviso parte da solo.');
    if (!indirizzoValido(v.email)) return ko(400, 'La richiesta non ha un indirizzo email valido a cui mandare l\'avviso.');
    if (Date.now() - d.avvisoCliente < PAUSA_A_MANO_MS) return ko(429, 'L\'avviso è appena partito: aspetta un paio di minuti prima di rimandarlo.');
    const esito = await avvisaIlCliente(db, rifD, String(id), v, d, { forza: true });
    if (esito !== 'fatto') return ko(502, 'La mail non è partita: riprova fra poco.', { avviso: esito, diario: perStaff(await riletto(rifD, d)) });
    return { stato: 200, corpo: { ok: true, avviso: 'fatto', diario: perStaff(await riletto(rifD, d)) } };
}
/* Rigenera il collegamento personale: quelli spediti finora non aprono piu'
   niente. NON manda da se' quello nuovo (se lo si rigenera perche' l'indirizzo
   della richiesta e' sbagliato, non deve partire verso quell'indirizzo): il
   cliente lo riceve con il prossimo messaggio o con "Rimanda l'avviso". Chi lo
   puo' fare lo decide api/radar-bandi.js. */
async function rigenera(db, id, chi) {
    if (!R.idValido(id)) return ko(400, 'Richiesta non valida.');
    const io = indirizzo(chi && chi.email);
    const rifR = db.collection(R.COLL).doc(String(id)), rifD = db.collection(COLL).doc(String(id));
    const ora = Date.now();
    const esito = await db.runTransaction(async tx => {
        const a = await tx.get(rifR), b = await tx.get(rifD);
        if (!a.exists || !R.visibile(a.data(), io)) return { manca: true };
        if (!b.exists) return { vuoto: true };
        const d = normalizza(b.data());
        d.giro += 1; d.giroDal = ora; d.giroDa = io;
        // chi aveva il collegamento vecchio non deve poterne chiedere subito uno nuovo a raffica
        d.collegamenti = { giorno: '', quante: 0, ultimo: 0 };
        tx.set(rifD, d);
        return { d: d };
    });
    if (esito.manca) return NON_TROVATA();
    if (esito.vuoto) return ko(400, 'Il diario non è ancora stato aperto: non c\'è un collegamento da rigenerare.');
    return { stato: 200, corpo: { ok: true, diario: perStaff(esito.d) } };
}

/* ============================================================
   DALLA PAGINA DEL CLIENTE (api/radar-diario.js)
   Quello che arriva qui lo ha scritto chiunque abbia l'indirizzo della
   pagina: conta solo la firma del collegamento.
   ============================================================ */
// il diario e la sua richiesta, se il collegamento li apre; altrimenti null
function aperto(id, token, d) {
    return !!d && d.messaggi.some(m => m.da === 'studio') && N.firmaRadarDiarioValida(String(id), d.giro, String(token));
}
/* Apre il diario con il collegamento personale. Se c'e' un messaggio dello
   studio che il cliente non aveva ancora visto, resta scritto quando l'ha
   aperto (lo legge chi segue la richiesta: "letto dal cliente il..."). */
async function leggiCliente(db, id, token) {
    if (!R.idValido(id) || !gettoneValido(token)) return COLLEGAMENTO_KO();
    const rifR = db.collection(R.COLL).doc(String(id)), rifD = db.collection(COLL).doc(String(id));
    const sd = await rifD.get();
    const d = sd.exists ? normalizza(sd.data()) : null;
    if (!aperto(id, token, d)) return COLLEGAMENTO_KO();
    const sr = await rifR.get();
    if (!sr.exists) return COLLEGAMENTO_KO();
    if (ultimoDi(d, 'studio') > d.lettoCliente) {
        const ora = Date.now();
        // un campo solo, scritto da solo: non tocca i messaggi che arrivano intanto
        try { await rifD.update({ lettoCliente: ora }); d.lettoCliente = ora; }
        catch (e) { console.warn('Radar bandi, diario: lettura del cliente non segnata:', R.motivo(e)); }
    }
    return { stato: 200, corpo: { ok: true, diario: perCliente(d, sr.data() || {}) } };
}
/* La risposta del cliente: si scrive nel diario e parte l'avviso a chi lo
   segue. Al cliente non si dice com'e' andata la mail: il messaggio e' agli
   atti comunque. */
async function scriviCliente(db, id, token, testo, opz) {
    if (!R.idValido(id) || !gettoneValido(token)) return COLLEGAMENTO_KO();
    const t = R.testoLungo(testo);
    if (!t) return ko(400, 'Scrivi il messaggio.', { campo: 'testo' });
    if (t.length > MAX_TESTO) return ko(400, 'Il messaggio è troppo lungo: al massimo ' + MAX_TESTO + ' caratteri.', { campo: 'testo' });
    const eco = contrassegno(opz && opz.eco);
    const rifR = db.collection(R.COLL).doc(String(id)), rifD = db.collection(COLL).doc(String(id));
    const ora = Date.now();
    const esito = await db.runTransaction(async tx => {
        const b = await tx.get(rifD), a = await tx.get(rifR);
        const d = b.exists ? normalizza(b.data()) : null;
        if (!aperto(id, token, d) || !a.exists) return { chiuso: true };
        const v = a.data() || {};
        if (eco && d.messaggi.slice(-10).some(m => m.da === 'cliente' && m.eco === eco)) return { v: v, d: d, doppione: true };
        const oggi = R.giornoItaliano(ora);
        const quante = d.risposte.giorno === oggi ? d.risposte.quante : 0;
        if (quante >= MAX_RISPOSTE_AL_GIORNO) return { troppe: true };
        if (pieno(d, t)) return { pieno: true };
        d.messaggi.push({ id: idMessaggio(ora), quando: ora, da: 'cliente', autore: '', nome: persona(v).slice(0, 160), testo: t, eco: eco });
        d.risposte = { giorno: oggi, quante: quante + 1, ultimo: ora };
        // chi scrive ha la pagina aperta: ha letto fin qui
        d.lettoCliente = ora;
        const s = sintesi(d);
        tx.set(rifD, d);
        tx.set(rifR, { diario: s }, { merge: true });
        return { v: Object.assign({}, v, { diario: s }), d: d };
    });
    if (esito.chiuso) return COLLEGAMENTO_KO();
    if (esito.troppe) return ko(429, 'Oggi hai già scritto molti messaggi: li stiamo leggendo. Riprova domani, oppure scrivi a info@nextgenerationbusiness.it.');
    if (esito.pieno) return ko(409, 'Il diario è pieno: per continuare scrivi a info@nextgenerationbusiness.it.', { pieno: true });
    if (!esito.doppione) {
        try { await avvisaLoStudio(db, rifD, String(id), esito.v, esito.d); }
        catch (e) { console.error('Radar bandi, diario: avviso di una risposta non riuscito:', R.motivo(e)); await segna(db, rifD, { studioDaAvvisare: true }); }
    }
    return { stato: 200, corpo: { ok: true, diario: perCliente(esito.d, esito.v) } };
}
/* "Mandami di nuovo il collegamento": dalla pagina, quando il collegamento
   non apre piu' (e' stato rigenerato, o la mail e' vecchia). Parte SOLO
   all'indirizzo scritto sulla richiesta, poche volte al giorno, e la risposta
   e' sempre "ok": chi prova identificativi a caso non impara niente. */
async function richiediCollegamento(db, id) {
    if (!R.idValido(id)) return { stato: 200, corpo: { ok: true } };
    const rifR = db.collection(R.COLL).doc(String(id)), rifD = db.collection(COLL).doc(String(id));
    const ora = Date.now();
    let esito = null;
    try {
        esito = await db.runTransaction(async tx => {
            const b = await tx.get(rifD), a = await tx.get(rifR);
            if (!b.exists || !a.exists) return null;
            const d = normalizza(b.data()), v = a.data() || {};
            if (!d.messaggi.some(m => m.da === 'studio') || !indirizzoValido(v.email)) return null;
            const oggi = R.giornoItaliano(ora);
            const quante = d.collegamenti.giorno === oggi ? d.collegamenti.quante : 0;
            if (quante >= MAX_COLLEGAMENTI_AL_GIORNO || ora - d.collegamenti.ultimo < PAUSA_COLLEGAMENTO_MS) return null;
            d.collegamenti = { giorno: oggi, quante: quante + 1, ultimo: ora };
            tx.set(rifD, d);
            return { v: v, d: d };
        });
    } catch (e) {
        console.error('Radar bandi, diario: richiesta del collegamento non riuscita:', R.motivo(e));
    }
    if (esito) await avvisaIlCliente(db, rifD, String(id), esito.v, esito.d, { forza: true, motivo: 'collegamento' });
    return { stato: 200, corpo: { ok: true } };
}

/* ============================================================
   GLI AVVISI RIMASTI INDIETRO (api/radar-riscontri.js, ogni mattina)
   Riprova le mail che non sono partite: al cliente (c'e' un messaggio
   per lui) e a chi segue la richiesta (il cliente ha risposto). Un
   diario rimasto senza la sua richiesta viene cancellato. Restituisce
   i conti; mai un errore per una mail non partita.
   ============================================================ */
async function ritenta(db) {
    const conti = { diari: 0, alCliente: 0, alloStudio: 0, falliti: 0, orfani: 0 };
    const snap = await db.collection(COLL).where('daRitentare', '==', true).limit(MAX_DA_RITENTARE).get();
    for (const s of snap.docs) {
        conti.diari++;
        const id = s.id, rifD = db.collection(COLL).doc(id);
        try {
            const d = normalizza(s.data());
            const sr = await db.collection(R.COLL).doc(id).get();
            if (!sr.exists) { await rifD.delete(); conti.orfani++; continue; }
            const v = sr.data() || {};
            if (d.clienteDaAvvisare) {
                const e = await avvisaIlCliente(db, rifD, id, v, d, { forza: true, ritentato: true });
                if (e === 'fatto') conti.alCliente++; else if (e === 'non-partito') conti.falliti++;
            }
            if (d.studioDaAvvisare) {
                const e = await avvisaLoStudio(db, rifD, id, v, await riletto(rifD, d), { forza: true, ritentato: true });
                if (e === 'fatto') conti.alloStudio++; else if (e === 'non-partito') conti.falliti++;
            }
        } catch (e) {
            conti.falliti++;
            console.error('Radar bandi, diario: avviso non ritentato:', R.motivo(e));
        }
    }
    return conti;
}

module.exports = {
    leggi, scrivi, avvisa, rigenera, leggiCliente, scriviCliente, richiediCollegamento, ritenta,
    collegamento, mailCliente, mailStudio, perStaff, perCliente, sintesi, nomeFirma,
    COLL, PAGINA, MAX_TESTO, MAX_MESSAGGI, MAX_RISPOSTE_AL_GIORNO, MAX_COLLEGAMENTI_AL_GIORNO,
    PAUSA_AVVISO_MS, PAUSA_A_MANO_MS, PAUSA_COLLEGAMENTO_MS, MAX_TENTATIVI
};
