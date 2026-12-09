/* ============================================================
   RADAR BANDI - il confronto giornaliero con i bandi pubblicati
   ------------------------------------------------------------
   Chi compila il questionario di Radar Bandi (lib/radar-bandi.js) ci
   lascia l'investimento che ha in mente: da quel momento i bandi li
   seguiamo noi. Questo e' il pezzo che lo fa davvero: una volta al
   giorno confronta ogni richiesta ancora aperta con i bandi pubblicati
   sul sito (bandi/dati.js, letto dalla rete come fa la newsletter dei
   bandi) e, quando un bando e' RICONDUCIBILE a una richiesta, lo
   scrive sulla richiesta e avvisa per email chi la segue.

   QUANDO UN BANDO E' RICONDUCIBILE A UNA RICHIESTA. Due condizioni,
   tutte e due leggibili da chi riceve l'avviso:
     - il TERRITORIO: il bando e' nazionale, oppure e' della regione
       dove si fara' l'investimento. Chi ha risposto "piu' regioni o
       tutta Italia" si confronta anche con i bandi regionali (non si
       sa in quali regioni ha sede: l'avviso dice di quale regione e'
       il bando);
     - la FINALITA': almeno una finalita' del bando corrisponde a cio'
       che l'impresa vuole finanziare (FINALITA_DI, qui sotto). Chi
       sta avviando un'impresa (da costituire, attiva da meno di un
       anno, senza un bilancio) si confronta anche con i bandi per le
       nuove imprese; al contrario, un bando per le nuove imprese non
       si segnala a un'impresa con piu' di cinque anni che non ha
       chiesto di avviarne una.
   I bandi chiusi non contano; quelli annunciati ("in arrivo") e quelli
   che devono ancora aprire si'. E' un'INDICAZIONE, non una verifica
   dei requisiti: beneficiari, codici ATECO, soglie e spese ammissibili
   li guarda chi legge l'avviso. Per questo la mail lo dice.

   GLI AVVISI. Una mail al giorno, e solo se c'e' qualcosa di NUOVO.
   A chi arriva dipende da come la richiesta e' stata smistata
   (lib/radar-bandi.js):
     - CONDIVISA: un'unica mail ai referenti dei bandi (gli stessi
       destinatari delle richieste: lib/richieste-bandi.js);
     - RISERVATA, o ancora DA SMISTARE: una mail a parte, solo a chi
       l'ha riservata (o a chi smista). Nella mail dei referenti non
       compare.
   Una coppia richiesta-bando si segnala una volta sola a ciascun
   pubblico: `riscontriAvvisati` sono i bandi gia' detti a tutti i
   referenti, `riscontriAvvisatiSolo` quelli detti solo a chi l'ha
   riservata o la doveva smistare. Cosi' un bando segnalato a lui solo,
   se poi la richiesta viene condivisa, al giro dopo arriva anche agli
   altri; e una richiesta condivisa che torna riservata non gli
   risegnala quello che ha gia' ricevuto.

   GLI INOLTRI RIMASTI INDIETRO. Una richiesta condivisa la cui mail
   agli altri referenti non e' partita (`altriAvvisati: false`) viene
   rimandata da qui, prima degli avvisi.

   L'ORDINE CONTA. Prima si spedisce, poi si segna come avvisato: se la
   posta non parte, il giorno non viene chiuso e il giro successivo
   riprova (per questo il lavoro e' programmato piu' volte nella
   mattina: fatto una volta, le altre non fanno niente). I bandi
   riconducibili si scrivono comunque sulla richiesta (`riscontri`):
   nell'area riservata si vedono anche se la mail non e' partita.
   Si scrive con `update`, mai con `set`: una richiesta cancellata
   mentre il giro gira non deve tornare in archivio come scheda vuota.

   Se il sito non risponde, o l'elenco dei bandi arriva vuoto, non si
   tocca niente: un elenco vuoto per sbaglio cancellerebbe i riscontri
   di tutte le richieste.
   ============================================================ */

'use strict';

const nodemailer = require('nodemailer');
const { avvolgi, senzaTrattiniLunghi } = require('./mail-layout');
const R = require('./radar-bandi');
const DATI = require('./dati-bandi');
const RICHIESTE = require('./richieste-bandi');

const SITO = 'https://nextgenerationbusiness.it';
const AREA = SITO + '/area-riservata/';
const PAGINA_BANDI = SITO + '/bandi/';
const MAX_RICHIESTE = 1000;
const MAX_RISCONTRI = 20;        // per richiesta: oltre, l'elenco non lo legge piu' nessuno
const MAX_AVVISATI = 400;
const PAUSA_A_MANO_MS = 2 * 60 * 1000;

/* Che cosa vuole finanziare l'impresa (le voci del questionario) e a quali
   finalita' dei bandi corrisponde (le chiavi di FINALITA in bandi/dati.js).
   "Altro" non corrisponde a niente: da solo non fa scattare avvisi. */
const FINALITA_DI = {
    'macchinari': ['investimenti'],
    'immobili': ['investimenti'],
    'digitale': ['digitale'],
    'energia': ['energia'],
    'ricerca': ['ricerca'],
    'export': ['export'],
    'personale': ['lavoro'],
    'startup': ['startup'],
    'proprieta': ['proprieta-industriale', 'certificazioni'],
    'altro': []
};
const STATI_BANDO = { 'aperto': 'Aperto', 'in-apertura': 'In apertura', 'atteso': 'In arrivo' };

function rifMeta(db) { return db.collection('meta').doc('radarRiscontri'); }
function motivo(e) { return String((e && e.message) || e || 'errore').slice(0, 200); }
function esc(x) {
    return String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]));
}
function giornoItaliano(ms) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
}
// '2026-12-31' -> '31/12/2026'
function dataLeggibile(g) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(g || ''));
    return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
}
// due nomi di regione sono la stessa regione anche se scritti con o senza trattino o apostrofo
function forma(s) {
    return String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/* Le finalita' che una richiesta cerca. */
function nascente(r) {
    return r.dimensione === 'da-costituire' || r.anni === 'da-costituire' || r.anni === 'meno-1' || r.ricavi === 'nessuno';
}
function finalitaCercate(r) {
    const volute = {};
    (Array.isArray(r.ambiti) ? r.ambiti : []).forEach(a => { (FINALITA_DI[a] || []).forEach(f => { volute[f] = true; }); });
    if (nascente(r)) volute.startup = true;
    return volute;
}

/* I bandi ancora vivi, con il loro stato a oggi. `letti` e' quello che
   restituisce DATI.leggiFile: le schede e, in `grezzi`, i campi che la
   newsletter non usa (qui serve `atteso`). */
function bandiVivi(letti, oggi) {
    const attesi = {};
    (Array.isArray(letti.grezzi) ? letti.grezzi : []).forEach(g => { if (g && g.atteso === true && typeof g.id === 'string') attesi[g.id] = true; });
    return (letti.bandi || []).map(b => Object.assign({}, b, { stato: attesi[b.id] ? 'atteso' : DATI.statoAl(b, oggi) }))
        .filter(b => b.stato !== 'chiuso');
}

/* Un bando e' riconducibile a una richiesta? Restituisce le finalita' in
   comune (il "perche'"), oppure null. */
function riscontro(r, b) {
    const nazionale = forma(b.regione) === 'nazionale';
    if (!nazionale && r.regione !== 'piu-regioni' && forma(R.REGIONI[r.regione]) !== forma(b.regione)) return null;
    const cercate = finalitaCercate(r);
    const comuni = (b.finalita || []).filter(f => cercate[f]);
    if (!comuni.length) return null;
    // un bando per le nuove imprese non riguarda un'impresa con piu' di cinque anni che non vuole avviarne una
    if ((b.finalita || []).indexOf('startup') >= 0 && !cercate.startup && r.anni === 'oltre-5') return null;
    return comuni;
}

/* Tutti i bandi riconducibili a una richiesta: prima i nazionali e quelli gia'
   aperti, poi gli altri, in ordine di titolo. */
function riscontri(r, vivi) {
    const peso = b => (forma(b.regione) === 'nazionale' ? 0 : 10) + ({ 'aperto': 0, 'in-apertura': 1, 'atteso': 2 }[b.stato] || 0);
    const out = [];
    vivi.forEach(b => {
        const comuni = riscontro(r, b);
        if (comuni) out.push({ b: b, comuni: comuni });
    });
    out.sort((x, y) => peso(x.b) - peso(y.b) || String(x.b.titolo).localeCompare(String(y.b.titolo), 'it'));
    return out.slice(0, MAX_RISCONTRI);
}

// quello che resta scritto sulla richiesta, e che legge l'area riservata
function perScheda(x, dal, etFinalita) {
    const b = x.b;
    const comuni = x.comuni.slice(0, 6);
    return {
        id: b.id, titolo: b.titolo, ente: b.ente || '', regione: b.regione || '', stato: b.stato,
        apertura: b.apertura || '', chiusura: b.chiusura || '', comuni: comuni,
        // il "perche'" gia' in chiaro, con le parole del sito: l'area riservata non lo riscrive
        perche: comuni.map(k => String((etFinalita && etFinalita[k]) || k).slice(0, 80)), dal: dal
    };
}
function quandoBando(b) {
    if (b.stato === 'atteso') return 'In arrivo';
    if (b.stato === 'in-apertura') return 'Apre il ' + dataLeggibile(b.apertura);
    return 'Aperto' + (b.chiusura ? ' fino al ' + dataLeggibile(b.chiusura) : '');
}

/* --- la mail --- */
function trasporto() {
    return nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 465,
        secure: (Number(process.env.SMTP_PORT) || 465) === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 15000, dnsTimeout: 5000
    });
}
function mittente() {
    const ind = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER;
    const nome = (process.env.SMTP_FROM_NAME || 'Revilaw S.p.A.').replace(/[\r\n]/g, ' ').slice(0, 80);
    return '"' + nome + '" <' + ind + '>';
}

/* voci: [{ r: la richiesta, nuovi: [{ b, comuni }] }]. `riservate` dice a chi
   legge che la mail e' arrivata solo a lui. etFinalita: le etichette del sito. */
function componi(voci, etFinalita, riservate) {
    const nBandi = voci.reduce((n, v) => n + v.nuovi.length, 0);
    const et = R.etichette;
    const fin = k => (etFinalita && etFinalita[k]) || k;
    const blocchi = voci.map(v => {
        const r = v.r, e = et(r);
        const chi = [r.nome, r.cognome].filter(Boolean).join(' ');
        const righe = v.nuovi.map(x => {
            const b = x.b;
            return '<tr><td style="padding:8px 0;border-top:1px solid #e2e8f0;text-align:left;">'
                + '<a href="' + PAGINA_BANDI + '#' + esc(b.id) + '" style="color:#164068;font-weight:bold;">' + esc(b.titolo) + '</a>'
                + '<div style="font-size:13px;color:#475569;">' + esc([b.ente, b.regione].filter(Boolean).join(' · ')) + '</div>'
                + '<div style="font-size:13px;">' + esc(quandoBando(b)) + (b.importo ? ' · ' + esc(b.importo) : '') + '</div>'
                + '<div style="font-size:13px;color:#475569;">Perché: ' + esc(x.comuni.map(fin).join('; ')) + '</div>'
                + '</td></tr>';
        }).join('');
        return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 18px;background-color:#f0f4f8;border:1px solid #c8d8e8;border-radius:8px;"><tr><td style="padding:12px 16px;">'
            + '<div style="font-size:16px;font-weight:bold;color:#0A2844;text-align:left;">' + esc(r.azienda || chi || 'Richiesta')
            + (riservate ? ' <span style="font-size:12px;font-weight:normal;color:#5B4B8A;">(' + (r.daSmistare === true ? 'da smistare' : 'riservata a te') + ')</span>' : '') + '</div>'
            + '<div style="font-size:13px;color:#475569;text-align:left;">' + esc([chi, r.email, r.telefono].filter(Boolean).join(' · ')) + '</div>'
            + '<div style="margin:4px 0 6px;font-size:13px;text-align:left;">Vuole finanziare: ' + esc(e.ambiti.join('; ')) + ' · ' + esc(e.regione) + (e.importo ? ' · ' + esc(e.importo) : '') + '</div>'
            + '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="font-size:14px;">' + righe + '</table>'
            + '</td></tr></table>';
    }).join('');
    const quante = nBandi === 1 ? '1 bando riconducibile' : nBandi + ' bandi riconducibili';
    const aChi = voci.length === 1 ? 'a 1 richiesta' : 'a ' + voci.length + ' richieste';
    const dentro = '<div style="margin:0 0 6px;font-size:11px;font-weight:bold;letter-spacing:1.2px;text-transform:uppercase;color:#2A5A85;text-align:left;">Radar Bandi · confronto con i bandi pubblicati' + (riservate ? ' · solo per te' : '') + '</div>'
        + '<p style="margin:0 0 14px;text-align:left;">Il confronto di oggi fra le richieste aperte e i bandi pubblicati sul sito ha trovato <b>' + quante + '</b> ' + aChi + '.'
        + (riservate ? ' Sono richieste riservate a te o ancora da smistare: questa mail arriva solo a te.' : '') + '</p>'
        + blocchi
        + '<p style="margin:0 0 6px;font-size:13px;color:#475569;text-align:left;">È un\'indicazione da verificare: il confronto guarda dove si fa l\'investimento e a che cosa serve, non i requisiti del bando (beneficiari, codici ATECO, soglie, spese ammissibili). Ogni coppia richiesta-bando viene segnalata una volta sola.</p>'
        + '<p style="margin:0;font-size:13px;color:#475569;text-align:left;">Le richieste, con i bandi riconducibili a ciascuna, sono nell\'area riservata, sezione Radar Bandi: <a href="' + AREA + '" style="color:#164068;">' + AREA.replace('https://', '') + '</a></p>';
    const testo = ['RADAR BANDI - confronto con i bandi pubblicati' + (riservate ? ' (solo per te)' : ''),
        'Il confronto di oggi ha trovato ' + quante + ' ' + aChi + '.' + (riservate ? ' Sono richieste riservate a te o ancora da smistare: questa mail arriva solo a te.' : ''),
        voci.map(v => {
            const r = v.r, e = et(r);
            return (r.azienda || [r.nome, r.cognome].filter(Boolean).join(' ')) + ' (' + r.email + ')' + (riservate ? ' - ' + (r.daSmistare === true ? 'da smistare' : 'riservata a te') : '') + '\nVuole finanziare: ' + e.ambiti.join('; ') + ' - ' + e.regione + '\n'
                + v.nuovi.map(x => '- ' + x.b.titolo + ' (' + [x.b.ente, x.b.regione].filter(Boolean).join(', ') + ') - ' + quandoBando(x.b) + ' - ' + PAGINA_BANDI + '#' + x.b.id + '\n  Perché: ' + x.comuni.map(fin).join('; ')).join('\n');
        }).join('\n\n'),
        'È un\'indicazione da verificare: il confronto guarda dove si fa l\'investimento e a che cosa serve, non i requisiti del bando.',
        'Area riservata, sezione Radar Bandi: ' + AREA].join('\n\n');
    const oggetto = senzaTrattiniLunghi('Radar Bandi' + (riservate ? ' (solo per te)' : '') + ': ' + quante + ' ' + aChi
        + (voci.length === 1 ? ' - ' + (voci[0].r.azienda || '') : '')).replace(/[\r\n]+/g, ' ').slice(0, 250);
    return { oggetto: oggetto, html: avvolgi(dentro), testo: senzaTrattiniLunghi(testo) };
}

/* --- il giro ---
   opz: { forza: salta il "gia' fatto oggi" (il pulsante dell'area riservata),
          url: da dove leggere i bandi (per le prove) }.
   Restituisce i conti; mai un errore per una mail non partita. */
async function giro(db, opz) {
    opz = opz || {};
    const ora = Date.now();
    const oggi = giornoItaliano(ora);
    const meta = await rifMeta(db).get();
    const m = meta.exists ? (meta.data() || {}) : {};
    if (!opz.forza && m.giorno === oggi) return { giaFatto: true };
    if (opz.forza && ora - (Number(m.quando) || 0) < PAUSA_A_MANO_MS) return { troppoPresto: true };

    let letti;
    try {
        letti = await require('./newsletter-bandi').leggiBandiDalSito(opz);
    } catch (e) {
        return { erroreSito: motivo(e) };
    }
    if (!letti || !Array.isArray(letti.bandi) || !letti.bandi.length) return { erroreSito: 'l\'elenco dei bandi e\' vuoto' };
    const vivi = bandiVivi(letti, oggi);

    const snap = await db.collection(R.COLL).orderBy('quando', 'desc').limit(MAX_RICHIESTE).get();
    const conti = { richieste: 0, conRiscontri: 0, nuovi: 0, mail: 0, mailFallite: 0, bandi: vivi.length, inoltri: 0 };
    const lavori = [];       // una voce per richiesta aperta
    const daInoltrare = [];  // condivise, ma agli altri referenti la mail della richiesta non e' partita
    const smista = R.smistatore();
    snap.forEach(d => {
        const v = d.data() || {};
        if (v.daSmistare !== true && !v.riservata && v.altriAvvisati === false) daInoltrare.push({ rif: d.ref, v: v });
        if (v.stato === 'evasa') return;
        conti.richieste++;
        const trovati = riscontri(v, vivi);
        if (trovati.length) conti.conRiscontri++;
        const prima = {};
        (Array.isArray(v.riscontri) ? v.riscontri : []).forEach(x => { if (x && x.id) prima[x.id] = x; });
        // a chi va l'avviso: '' = ai referenti dei bandi; altrimenti a quell'indirizzo soltanto
        // (chi l'ha riservata, oppure chi smista finche' non ha deciso)
        const chiave = v.daSmistare === true ? smista : String(v.riservata || '').toLowerCase();
        const dettiATutti = Array.isArray(v.riscontriAvvisati) ? v.riscontriAvvisati.map(String) : [];
        const dettiASolo = Array.isArray(v.riscontriAvvisatiSolo) ? v.riscontriAvvisatiSolo.map(String) : [];
        // quello che ha ricevuto con tutti, chi l'ha riservata l'ha gia' ricevuto; non il contrario
        const avvisati = chiave ? dettiASolo : dettiATutti;
        const giaDetti = {};
        (chiave ? dettiATutti.concat(dettiASolo) : dettiATutti).forEach(id => { giaDetti[id] = true; });
        const lista = trovati.map(x => perScheda(x, (prima[x.b.id] && Number(prima[x.b.id].dal)) || ora, letti.finalita));
        const nuovi = trovati.filter(x => !giaDetti[x.b.id]);
        // si riscrive solo se l'elenco e' cambiato: mille richieste ferme non sono mille scritture al giorno
        const firma = l => l.map(x => x.id + ':' + x.stato + ':' + (x.chiusura || '')).join('|');
        const cambiato = firma(lista) !== firma(Array.isArray(v.riscontri) ? v.riscontri : []);
        lavori.push({ rif: d.ref, r: v, lista: lista, nuovi: nuovi, avvisati: avvisati, cambiato: cambiato, chiave: chiave });
    });

    // gli inoltri rimasti indietro: prima degli avvisi, cosi' chi riceve un avviso ha gia' la richiesta
    for (const x of daInoltrare) {
        const esito = await R.inoltra(x.rif, x.v);
        if (esito === 'fatto') conti.inoltri++;
        else if (esito === 'non-partito') conti.mailFallite++;
    }

    // gli avvisi: uno per i referenti, uno per ciascuno che ha richieste riservate
    const gruppi = {};
    lavori.forEach(l => { if (l.nuovi.length) (gruppi[l.chiave] = gruppi[l.chiave] || []).push(l); });
    const spedite = {};
    const chiavi = Object.keys(gruppi);
    if (chiavi.length) {
        const trans = trasporto();
        for (const chiave of chiavi) {
            const voci = gruppi[chiave].map(l => ({ r: l.r, nuovi: l.nuovi }));
            const a = chiave ? [chiave] : RICHIESTE.destinatari();
            const mail = componi(voci, letti.finalita, !!chiave);
            try {
                await trans.sendMail({ from: mittente(), to: a.join(', '), subject: mail.oggetto, html: mail.html, text: mail.testo });
                spedite[chiave] = true;
                conti.mail++;
                conti.nuovi += voci.reduce((n, v) => n + v.nuovi.length, 0);
            } catch (e) {
                conti.mailFallite++;
                console.error('Radar bandi, avviso dei riscontri non partito' + (chiave ? ' (richieste riservate)' : '') + ':', motivo(e));
            }
        }
        try { trans.close(); } catch (_) { /* niente da chiudere */ }
    }

    // sulla richiesta: i bandi riconducibili di oggi e, se la mail e' partita, quelli gia' segnalati
    for (const l of lavori) {
        const patch = {};
        if (l.cambiato) { patch.riscontri = l.lista; patch.riscontriQuando = ora; }
        if (l.nuovi.length && spedite[l.chiave]) {
            patch[l.chiave ? 'riscontriAvvisatiSolo' : 'riscontriAvvisati'] = l.avvisati.concat(l.nuovi.map(x => x.b.id)).slice(-MAX_AVVISATI);
        }
        if (!Object.keys(patch).length) continue;
        try { await l.rif.update(patch); }
        catch (e) { console.warn('Radar bandi, riscontri non scritti su una richiesta (cancellata nel frattempo?):', motivo(e)); }
    }

    // il giorno si chiude solo se nessuna mail e' rimasta indietro: altrimenti il prossimo giro riprova
    const fatto = { quando: ora, conti: conti };
    if (!conti.mailFallite) fatto.giorno = oggi;
    try { await rifMeta(db).set(fatto, { merge: true }); }
    catch (e) { console.error('Radar bandi, riscontri: battito non scritto:', motivo(e)); }
    return conti;
}

/* Quando e' stato fatto l'ultimo confronto: lo mostra l'area riservata. */
async function ultimo(db) {
    try {
        const s = await rifMeta(db).get();
        const d = s.exists ? (s.data() || {}) : {};
        return { quando: Number(d.quando) || 0 };
    } catch (e) {
        return { quando: 0 };
    }
}

module.exports = {
    giro, ultimo, riscontro, riscontri, bandiVivi, finalitaCercate, componi, quandoBando,
    FINALITA_DI, STATI_BANDO, MAX_RISCONTRI, PAUSA_A_MANO_MS
};
