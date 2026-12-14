/* ============================================================
   LE CLAUSOLE DELLE SPESE NEI MANDATI SU MODELLO PDF
   ------------------------------------------------------------
   Nei modelli PDF dei mandati ("Altre spese e modalita' di
   fatturazione") due capoversi dipendono dall'incarico: quello
   delle SPESE VIVE e quello delle SPESE FORFETTARIE. Nel modello
   sono testo fisso; qui si riscrivono con i dati dell'incarico.

   1. SPESE VIVE. Ogni mandato ha tre versioni. Nel modello di
   sempre la clausola dice:

       I corrispettivi sopra indicati riguardano esclusivamente
       le prestazioni professionali per la revisione legale e non
       comprendono le spese sostenute per lo svolgimento del
       lavoro, quali, indicativamente, le spese relative a viaggi,
       vitto e alloggio, che verranno addebitate alla societa'
       nella stessa misura in cui sono
       sostenute.

   SECONDA VERSIONE, rimborso entro un limite annuo. Cambia solo
   l'ultima riga, che diventa:

       sostenute, entro il limite massimo di euro 1500 per
       ciascun esercizio.

   TERZA VERSIONE, nessun rimborso. Cambia tutto il capoverso:

       I corrispettivi sopra indicati riguardano le prestazioni
       professionali per la revisione legale e comprendono le
       spese sostenute per lo svolgimento del lavoro, quali,
       indicativamente, le spese relative a viaggi, vitto e
       alloggio, che restano a carico di REVILAW S.p.A. e non
       verranno pertanto addebitate alla societa'.

   e nel capoverso che segue "inoltre" diventa "invece".

   2. SPESE FORFETTARIE. Nel modello il capoverso dice:

       Saranno addebitate alla societa', inoltre, tutte le spese
       accessorie relative alla tecnologia, banche dati,
       software, ecc. ed ai servizi di segreteria e
       comunicazione, nella misura forfettaria del 5% degli
       onorari fatturati, nonche' l'IVA.

   Il 5% e' quello scritto nel modello: sull'incarico la
   percentuale si sceglie. Se e' un'altra, qui si cambia il
   numero (e la preposizione: "del 7,5%", "dell'8%"). Se
   l'incarico non prevede spese forfettarie, il capoverso viene
   sostituito da:

       Ai corrispettivi e alle spese sopra indicati si aggiunge
       l'IVA.

   ("e alle spese" manca nella terza versione, dove le spese vive
   non si addebitano.)

   Il tutto si RICAVA dal modello di sempre, senza che lo studio
   debba preparare e caricare altri PDF: le righe da cambiare
   vengono tolte dalla pagina (tolte davvero, non coperte) e
   riscritte nello stesso punto, con lo stesso corpo e fra gli
   stessi margini. Il resto del modello non si tocca: campi,
   pagine e impaginazione restano quelli. Le righe che non
   cambiano non vengono nemmeno riscritte.

   Il nuovo testo non si scrive a mano: si ottiene dal testo del
   modello con i ritocchi di SENZA_RIMBORSO, FRASE e FORFAIT, qui
   sotto. Cosi' restano le parole del modello ("alla societa'").

   Se un domani il modello cambia e un capoverso non si trova,
   compare due volte, non e' piu' quello atteso o il nuovo testo
   non ci sta, ci si ferma con un errore che dice che cosa non va
   (clausolaSpese = true; forfait = true se riguarda le spese
   forfettarie).

   Prima di restituire il PDF c'e' un controllo: le pagine toccate
   vengono rilette e confrontate riga per riga con quelle del
   modello. Devono essere cambiate solo le righe riscritte, e
   devono dire esattamente il testo atteso; altrimenti errore.

   Le stesse frasi, per gli Enti del Terzo Settore, stanno in
   mandato-ets.js.

   Lo carica app.js quando stampa un mandato. Servono pdf-lib e
   pdf.js.
   ============================================================ */
(function (radice) {
    'use strict';

    const STUDIO = 'REVILAW S.p.A.';
    // come finisce la clausola nel modello di sempre (si confronta senza spazi e senza maiuscole)
    const FINE_CLAUSOLA = 'nella stessa misura in cui sono sostenute.';
    // come comincia il capoverso della clausola
    const INIZIO_CLAUSOLA = /^I corrispettivi sopra indicati/i;
    // seconda versione: al posto del punto finale va ", entro il limite ... esercizio."
    const FRASE = { prima: ', entro il limite massimo di ', importo: 'euro {importo}', dopo: ' per ciascun esercizio.' };
    // terza versione: i ritocchi al capoverso della clausola (ognuno deve trovare il suo punto) ...
    const SENZA_RIMBORSO = [
        { cerca: /riguardano esclusivamente le prestazioni/, metti: 'riguardano le prestazioni' },
        { cerca: /e non comprendono le spese/, metti: 'e comprendono le spese' },
        { cerca: /che verranno addebitate (.{3,40}?) nella stessa misura in cui sono sostenute\.$/, metti: 'che restano a carico di ' + STUDIO + ' e non verranno pertanto addebitate $1.' }
    ];
    /* Il capoverso delle spese forfettarie, letto di seguito (le righe unite da uno spazio).
       I pezzi: 1 "Saranno addebitate alla societa'", 2 "inoltre" o "invece", 3 fino a
       "... nella misura forfettaria ", 4 "del " (o "dell'"), 5 la percentuale, 6 "% degli
       onorari fatturati, nonche' ", 7 "l'IVA" (con l'apostrofo del modello). */
    const FORFAIT = /^(Saranno addebitate .{3,40}?), (inoltre|invece), (.{20,300}? nella misura forfettaria )(del |dell[’'‘] ?)(\d{1,3}(?:[.,]\d{1,2})?)( ?% degli onorari fatturati, nonch[éè] )(l[’'‘]IVA)\.$/;
    const INIZIO_FORFAIT = /^Saranno addebitate /;
    // senza spese forfettarie, al posto del capoverso ({spese}: " e alle spese", non nella terza versione)
    const SOLO_IVA = 'Ai corrispettivi{spese} sopra indicati si aggiunge {iva}.';

    /* Il testo che si riscrive viene in parte dal modello: deve essere fatto di lettere,
       cifre e punteggiatura. Se il PDF e' codificato male (una "a" accentata letta come
       un altro segno) si finirebbe per scrivere quel segno: meglio fermarsi. */
    const LEGGIBILE = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9 .,;:!?'’‘"“”«»()\-–%\/&°€]*$/;

    const TOLLERANZA_RIGA = 0.75;   // punti: due pezzi di testo stanno sulla stessa riga
    const TOLLERANZA_X = 1.5;       // punti: margine intorno alla riga da togliere

    function errore(msg, delForfait) {
        const e = new Error(msg);
        e.clausolaSpese = true;     // app.js lo riconosce e spiega come rimediare
        if (delForfait) e.forfait = true;   // riguarda il capoverso delle spese forfettarie
        return e;
    }

    /* "del 5%", ma "dell'8%": davanti ai numeri che si leggono con una vocale (uno, otto,
       undici, ottanta...) la preposizione si apostrofa. apostrofo: quello del modello. */
    function delPerc(perc, apostrofo) {
        const n = Math.floor(numeroPerc(perc));
        const vocale = n === 1 || n === 8 || n === 11 || (n >= 80 && n <= 89);
        return (vocale ? 'dell' + (apostrofo || '’') : 'del ') + perc;
    }

    // una percentuale scritta all'italiana ("5", "7,5") come numero; NaN se non lo e'
    const numeroPerc = t => /^\d{1,3}([.,]\d{1,2})?$/.test(String(t).trim()) ? parseFloat(String(t).trim().replace(',', '.')) : NaN;

    const senzaSpazi = s => String(s || '').replace(/\s+/g, '').toLowerCase();

    /* ---------- lettura del testo con pdf.js: righe con posizione ---------- */

    async function apri(pdfjsLib, bytes) {
        // pdf.js si tiene il buffer che riceve: gli si da' una copia
        return pdfjsLib.getDocument({ data: new Uint8Array(bytes) }).promise;
    }

    async function righeDellaPagina(doc, numero) {
        const pagina = await doc.getPage(numero);
        const tc = await pagina.getTextContent();
        const righe = [];
        tc.items.forEach(it => {
            if (!it.str || !it.str.trim()) return;
            const t = it.transform;
            const y = t[5];
            let riga = righe.find(r => Math.abs(r.y - y) <= TOLLERANZA_RIGA);
            if (!riga) { riga = { y: y, pezzi: [] }; righe.push(riga); }
            const stile = (tc.styles && tc.styles[it.fontName]) || {};
            riga.pezzi.push({
                x: t[4], larghezza: it.width || 0, testo: it.str,
                corpo: Math.hypot(t[0], t[1]), dritto: Math.abs(t[1]) < 1e-3 && Math.abs(t[2]) < 1e-3 && t[0] > 0,
                carattere: it.fontName, famiglia: stile.fontFamily || ''
            });
        });
        righe.sort((a, b) => b.y - a.y);
        righe.forEach(r => {
            r.pezzi.sort((a, b) => a.x - b.x);
            r.x0 = r.pezzi[0].x;
            const ultimo = r.pezzi[r.pezzi.length - 1];
            r.x1 = ultimo.x + ultimo.larghezza;
            // il testo della riga, con uno spazio dove fra due pezzi c'e' un vuoto
            let testo = '';
            r.pezzi.forEach((p, i) => {
                if (i) {
                    const prec = r.pezzi[i - 1];
                    const vuoto = p.x - (prec.x + prec.larghezza);
                    if (vuoto > p.corpo * 0.15 && !/\s$/.test(testo) && !/^\s/.test(p.testo)) testo += ' ';
                }
                testo += p.testo;
            });
            r.testo = testo.replace(/\s+/g, ' ').trim();
        });
        return righe;
    }

    /* Cerca in tutto il modello (pagine[n - 1] = le righe della pagina n) la riga con cui
       finisce la clausola delle spese vive: la riga che termina con "sostenute." e che,
       letta di seguito a quelle sopra, chiude la frase "... nella stessa misura in cui sono
       sostenute.". Deve essercene una sola. */
    function cercaClausola(pagine) {
        const fine = senzaSpazi(FINE_CLAUSOLA);
        const trovate = [];
        pagine.forEach((righe, n) => {
            righe.forEach((riga, i) => {
                if (!/sostenute\.$/i.test(riga.testo)) return;
                const sopra = righe.slice(Math.max(0, i - 3), i).map(r => r.testo).join(' ');
                if (!senzaSpazi(sopra + ' ' + riga.testo).endsWith(fine)) return;
                trovate.push({ pagina: n + 1, indice: i, riga: riga, righe: righe });
            });
        });
        return trovate;
    }

    /* Cerca il capoverso delle spese forfettarie: comincia con "Saranno addebitate" e, letto
       di seguito riga dopo riga (stesso margine, righe vicine), e' quello di FORFAIT.
       Restituisce { pagina, da, a, righe, pezzi } per ognuno che trova. */
    function cercaForfait(pagine) {
        const trovati = [];
        pagine.forEach((righe, n) => {
            righe.forEach((riga, i) => {
                if (!INIZIO_FORFAIT.test(riga.testo)) return;
                const corpo = riga.pezzi[0].corpo;
                let testo = '';
                for (let j = i; j < righe.length && j < i + 8; j++) {
                    if (j > i && (Math.abs(righe[j].x0 - riga.x0) >= 3 || righe[j - 1].y - righe[j].y >= corpo * 1.6)) break;
                    testo += (j > i ? ' ' : '') + righe[j].testo;
                    const pezzi = FORFAIT.exec(testo);
                    if (pezzi) { trovati.push({ pagina: n + 1, da: i, a: j, righe: righe, pezzi: pezzi }); break; }
                }
            });
        });
        return trovati;
    }

    // la riga e' scritta dritta, con un solo carattere e un solo corpo (quelli di "campione")
    const uniforme = (riga, campione) => riga.pezzi.every(p =>
        p.dritto && p.carattere === campione.carattere && Math.abs(p.corpo - campione.corpo) < 0.05);

    /* ---------- il flusso di contenuto della pagina ---------- */

    const SPAZI = { 0: 1, 9: 1, 10: 1, 12: 1, 13: 1, 32: 1 };
    const DELIMITATORI = '()<>[]{}/%';
    const perMatrice = (m, n) => [
        m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3],
        m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3],
        m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]
    ];

    /* Legge il flusso (una stringa, un carattere per byte) ed elenca gli operatori che
       scrivono testo: dove cominciano e finiscono nel flusso, in che punto della pagina
       parte il testo (x e y nello spazio della pagina) e con che colore. "certo" dice se
       il punto di partenza e' noto: lo e' subito dopo un operatore di posizionamento, non
       dopo un altro testo (li' la x dipende dalla larghezza di quello che precede). */
    function testiDelFlusso(t) {
        const n = t.length;
        const testi = [];
        let i = 0;
        let operandi = [];                       // { da, numero }
        let ctm = [1, 0, 0, 1, 0, 0];
        let tm = [1, 0, 0, 1, 0, 0], tlm = [1, 0, 0, 1, 0, 0];
        let interlinea = 0, colore = [0, 0, 0], certo = false;
        const pila = [];
        const numeri = quanti => operandi.slice(-quanti).map(o => o.numero);
        const sposta = (tx, ty) => { tlm = perMatrice([1, 0, 0, 1, tx, ty], tlm); tm = tlm; certo = true; };
        const scrive = (op, da, a) => {
            const p = perMatrice(tm, ctm);
            testi.push({ op: op, da: da, a: a, x: p[4], y: p[5], certo: certo, colore: colore });
            certo = false;
        };
        while (i < n) {
            const c = t.charCodeAt(i);
            if (SPAZI[c]) { i++; continue; }
            const ch = t[i];
            if (ch === '%') { while (i < n && t[i] !== '\n' && t[i] !== '\r') i++; continue; }
            const da = i;
            if (ch === '(') {                    // stringa fra parentesi, con parentesi annidate e \
                let livello = 1; i++;
                while (i < n && livello) {
                    if (t[i] === '\\') i += 2;
                    else { if (t[i] === '(') livello++; else if (t[i] === ')') livello--; i++; }
                }
                operandi.push({ da: da });
                continue;
            }
            if (ch === '<' && t[i + 1] !== '<') { // stringa esadecimale
                while (i < n && t[i] !== '>') i++;
                i++;
                operandi.push({ da: da });
                continue;
            }
            if (ch === '<' || ch === '>') { i += 2; operandi.push({ da: da }); continue; }   // << e >>
            if (ch === '[' || ch === ']' || ch === '{' || ch === '}') { i++; operandi.push({ da: da }); continue; }
            if (ch === '/') {                    // nome
                i++;
                while (i < n && !SPAZI[t.charCodeAt(i)] && DELIMITATORI.indexOf(t[i]) < 0) i++;
                operandi.push({ da: da });
                continue;
            }
            while (i < n && !SPAZI[t.charCodeAt(i)] && DELIMITATORI.indexOf(t[i]) < 0) i++;
            if (i === da) { i++; continue; }     // carattere inatteso: si salta
            const parola = t.slice(da, i);
            if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(parola)) { operandi.push({ da: da, numero: parseFloat(parola) }); continue; }
            if (parola === 'true' || parola === 'false' || parola === 'null') { operandi.push({ da: da }); continue; }

            // e' un operatore
            const primo = operandi.length ? operandi[0].da : da;
            let v;
            switch (parola) {
                case 'q': pila.push({ ctm: ctm, colore: colore, interlinea: interlinea }); break;
                case 'Q': { const s = pila.pop(); if (s) { ctm = s.ctm; colore = s.colore; interlinea = s.interlinea; } break; }
                case 'cm': v = numeri(6); if (v.length === 6 && v.every(isFinite)) ctm = perMatrice(v, ctm); break;
                case 'BT': tm = [1, 0, 0, 1, 0, 0]; tlm = tm; certo = true; break;
                case 'Tm': v = numeri(6); if (v.length === 6 && v.every(isFinite)) { tm = v; tlm = v; certo = true; } break;
                case 'Td': v = numeri(2); if (v.length === 2 && v.every(isFinite)) sposta(v[0], v[1]); break;
                case 'TD': v = numeri(2); if (v.length === 2 && v.every(isFinite)) { interlinea = -v[1]; sposta(v[0], v[1]); } break;
                case 'TL': v = numeri(1); if (isFinite(v[0])) interlinea = v[0]; break;
                case 'T*': sposta(0, -interlinea); break;
                case 'Tj': case 'TJ': scrive(parola, primo, i); break;
                case '\'': case '"': sposta(0, -interlinea); scrive(parola, primo, i); break;
                case 'g': v = numeri(1); colore = isFinite(v[0]) ? [v[0], v[0], v[0]] : null; break;
                case 'rg': v = numeri(3); colore = v.length === 3 && v.every(isFinite) ? v : null; break;
                case 'k': v = numeri(4); colore = v.length === 4 && v.every(isFinite)
                    ? [(1 - v[0]) * (1 - v[3]), (1 - v[1]) * (1 - v[3]), (1 - v[2]) * (1 - v[3])] : null; break;
                case 'sc': case 'scn': case 'cs': colore = null; break;   // altri spazi colore: non si indovina
                case 'ID': {                     // immagine in linea: i dati vanno saltati fino a EI
                    const resto = /[\0\t\n\f\r ]EI(?=[\0\t\n\f\r ]|$)/.exec(t.slice(i));
                    i = resto ? i + resto.index + resto[0].length : n;
                    break;
                }
                default: break;
            }
            operandi = [];
        }
        return testi;
    }

    // i byte del flusso di contenuto della pagina (uno solo, o piu' di seguito) come stringa
    function leggiContenuto(PDFLib, pagina) {
        const nodo = pagina.node;
        const contenuti = nodo.Contents();
        if (!contenuti) return '';
        const flussi = [];
        if (contenuti instanceof PDFLib.PDFArray) {
            for (let k = 0; k < contenuti.size(); k++) flussi.push(contenuti.lookup(k));
        } else flussi.push(contenuti);
        const pezzi = flussi.map(f => {
            const bytes = typeof f.getUnencodedContents === 'function'
                ? f.getUnencodedContents() : PDFLib.decodePDFRawStream(f).decode();
            let s = '';
            for (let k = 0; k < bytes.length; k += 8192) s += String.fromCharCode.apply(null, bytes.subarray(k, k + 8192));
            return s;
        });
        return pezzi.join('\n');
    }

    function scriviContenuto(PDFLib, pdf, pagina, testo) {
        const bytes = new Uint8Array(testo.length);
        for (let k = 0; k < testo.length; k++) bytes[k] = testo.charCodeAt(k) & 0xFF;
        const rif = pdf.context.register(pdf.context.flateStream(bytes));
        const nodo = pagina.node;
        const eraElenco = nodo.Contents() instanceof PDFLib.PDFArray;
        nodo.set(PDFLib.PDFName.of('Contents'), eraElenco ? pdf.context.obj([rif]) : rif);
    }

    /* Toglie dal flusso i testi che stanno sulle righe indicate (stessa altezza, partenza
       dentro la riga). Un testo che segue subito un altro senza riposizionarsi sta sulla
       stessa riga di quello: se il primo va tolto, va tolto anche lui. Restituisce anche
       quante delle righe indicate hanno perso almeno un testo. */
    function togliRighe(t, righe) {
        const testi = testiDelFlusso(t);
        let precedente = -1, colore = null;
        const daTogliere = [], toccate = {};
        testi.forEach(x => {
            let quale = -1;
            if (x.certo) {
                quale = righe.findIndex(r => Math.abs(x.y - r.y) <= TOLLERANZA_RIGA
                    && x.x >= r.x0 - TOLLERANZA_X && x.x <= r.x1 + TOLLERANZA_X);
            } else if (precedente >= 0 && Math.abs(x.y - righe[precedente].y) <= TOLLERANZA_RIGA) quale = precedente;
            if (quale >= 0) { if (!daTogliere.length) colore = x.colore; daTogliere.push(x); toccate[quale] = true; }
            precedente = quale;
        });
        let nuovo = t;
        daTogliere.reverse().forEach(x => {
            // ' e " vanno anche a capo: resta l'andata a capo, il testo no
            const resta = x.op === '\'' || x.op === '"' ? ' T* ' : ' ';
            nuovo = nuovo.slice(0, x.da) + resta + nuovo.slice(x.a);
        });
        return { testo: nuovo, righeToccate: Object.keys(toccate).length, colore: colore };
    }

    /* ---------- le versioni ---------- */

    // spezza il testo in righe che stanno nella larghezza data (misura: larghezza di un testo)
    function aCapo(testo, misura, larghezza) {
        const righe = [];
        let riga = '';
        testo.split(/\s+/).filter(Boolean).forEach(parola => {
            const prova = riga ? riga + ' ' + parola : parola;
            if (riga && misura(prova, false) > larghezza + 0.5) { righe.push(riga); riga = parola; }
            else riga = prova;
        });
        if (riga) righe.push(riga);
        return righe;
    }

    /* ----- spese vive: le righe da riscrivere nel capoverso della clausola ----- */

    // seconda versione: sull'ultima riga, al posto del punto, il limite (l'importo in nero)
    function righeLimite(c, importo, misura) {
        const pezzi = [
            { testo: c.riga.testo.replace(/\.$/, '') + FRASE.prima, nero: false },
            { testo: FRASE.importo.replace('{importo}', importo), nero: true },
            { testo: FRASE.dopo, nero: false }
        ];
        if (pezzi.reduce((s, p) => s + misura(p.testo, p.nero), 0) > c.larghezza + 0.5) {
            throw errore('sull\'ultima riga della clausola delle spese vive non c\'è spazio per il limite');
        }
        return [{ da: c.indice, a: c.indice, nuove: [{ pezzi: pezzi, giustificata: false }] }];
    }

    // terza versione: tutto il capoverso, con i ritocchi di SENZA_RIMBORSO
    function righeSenzaRimborso(c, misura) {
        const righe = c.righe, indice = c.indice, riga = c.riga;
        // il capoverso: dall'ultima riga si risale fin dove comincia ("I corrispettivi sopra indicati ...")
        let inizio = indice;
        while (inizio > 0 && !INIZIO_CLAUSOLA.test(righe[inizio].testo)) {
            const su = righe[inizio - 1];
            const stessoCapoverso = Math.abs(su.x0 - riga.x0) < 3 && su.y - righe[inizio].y < c.corpo * 1.6 && indice - inizio < 8;
            if (!stessoCapoverso) break;
            inizio--;
        }
        if (!INIZIO_CLAUSOLA.test(righe[inizio].testo)) throw errore('non trovo l\'inizio del capoverso della clausola delle spese vive («I corrispettivi sopra indicati …»)');
        let testo = righe.slice(inizio, indice + 1).map(r => r.testo).join(' ');
        SENZA_RIMBORSO.forEach(r => {
            if (!r.cerca.test(testo)) throw errore('la clausola delle spese vive del modello non è scritta come quella attesa: non la so cambiare');
            testo = testo.replace(r.cerca, r.metti);
        });
        const nuove = aCapo(testo, misura, c.larghezza);
        return [{
            da: inizio, a: indice,
            nuove: nuove.map((t, k) => ({ pezzi: [{ testo: t, nero: false }], giustificata: k < nuove.length - 1 }))
        }];
    }

    /* ----- spese forfettarie: le righe da riscrivere nel loro capoverso ----- */

    /* I ritocchi al capoverso trovato (f, da cercaForfait): niente = resta com'e'.
       invece: nella terza versione "inoltre" diventa "invece". forfait: la percentuale
       dell'incarico ("7,5"); '' = le spese forfettarie non si addebitano; null = non si
       tocca. Restituisce null se non c'e' nulla da cambiare, altrimenti
       { sostituisci: testo } (tutto il capoverso) o { ritocchi: [{ dove, lungo, metti }] }. */
    function ritocchiForfait(f, invece, forfait) {
        const p = f.pezzi;
        if (forfait === '') {
            return { sostituisci: SOLO_IVA.replace('{spese}', invece ? '' : ' e alle spese').replace('{iva}', p[7]) };
        }
        const ritocchi = [];
        if (invece && p[2] === 'inoltre') ritocchi.push({ dove: p[1].length + 2, lungo: p[2].length, metti: 'invece' });
        if (forfait !== null && numeroPerc(p[5]) !== numeroPerc(forfait)) {
            // con la percentuale va anche la preposizione: "del 5%" -> "dell'8%"
            ritocchi.push({ dove: p[1].length + 2 + p[2].length + 2 + p[3].length, lungo: p[4].length + p[5].length, metti: delPerc(forfait, p[7].charAt(1)) });
        }
        return ritocchi.length ? { ritocchi: ritocchi } : null;
    }

    /* Applica i ritocchi alle righe del capoverso. Ogni ritocco cade dentro una riga: le
       altre restano quelle del modello, con i loro a capo. Solo se una riga ritoccata non
       sta piu' fra i margini si rifanno gli a capo, da quella riga in giu'. */
    function righeForfait(c, misura) {
        const vecchie = c.righe.slice(c.da, c.a + 1).map(r => r.testo);
        let nuove;
        if (c.cambio.sostituisci) nuove = aCapo(c.cambio.sostituisci, misura, c.larghezza);
        else {
            nuove = vecchie.slice();
            // dove comincia ogni riga nel testo letto di seguito
            const inizi = [];
            vecchie.reduce((da, t, k) => { inizi[k] = da; return da + t.length + 1; }, 0);
            c.cambio.ritocchi.slice().sort((a, b) => b.dove - a.dove).forEach(r => {
                let k = inizi.length - 1;
                while (k > 0 && inizi[k] > r.dove) k--;
                const da = r.dove - inizi[k];
                if (da + r.lungo > vecchie[k].length) throw errore('nel modello il capoverso delle spese forfettarie non è scritto come quello atteso: non lo so cambiare', true);
                nuove[k] = nuove[k].slice(0, da) + r.metti + nuove[k].slice(da + r.lungo);
            });
            const lunga = nuove.findIndex((t, k) => t !== vecchie[k] && misura(t, false) > c.larghezza + 0.5);
            if (lunga >= 0) nuove = nuove.slice(0, lunga).concat(aCapo(nuove.slice(lunga).join(' '), misura, c.larghezza));
        }
        if (nuove.length > vecchie.length) throw errore('il nuovo testo delle spese forfettarie non sta nelle righe del modello', true);
        // una riga alla volta: quelle uguali a prima non si toccano, quelle in piu' si tolgono
        const blocchi = [];
        vecchie.forEach((t, k) => {
            if (nuove[k] === t) return;
            blocchi.push({
                da: c.da + k, a: c.da + k,
                nuove: nuove[k] === undefined ? [] : [{ pezzi: [{ testo: nuove[k], nero: false }], giustificata: k < nuove.length - 1 }]
            });
        });
        return blocchi;
    }

    /* ----- il lavoro ----- */

    /* Dal modello (i byte del PDF) ricava quello con i capoversi delle spese scritti per
       l'incarico. opzioni:
         rimborso  'lista' (spese vive a pie' di lista: la clausola resta quella del
                   modello), 'limite' (seconda versione), 'nessuno' (terza);
         importo   il limite annuo, gia' formattato ("1500", "12.000", "1500,50"): serve
                   con 'limite';
         forfait   la percentuale delle spese forfettarie, scritta all'italiana ("5",
                   "7,5"); "0" o "" = non si addebitano; assente = il capoverso resta
                   quello del modello.
       Restituisce { bytes, cambiato, pagina, testo, forfaitModello }: cambiato = false (e
       bytes = quelli ricevuti) se il modello dice gia' quello che serve; forfaitModello e'
       la percentuale scritta nel modello. Se non ci riesce lancia un errore con
       clausolaSpese = true che dice perche'. */
    async function scrivi(PDFLib, pdfjsLib, modello, opzioni) {
        const o = opzioni || {};
        const rimborso = o.rimborso === 'limite' || o.rimborso === 'nessuno' ? o.rimborso : 'lista';
        const importo = String(o.importo || '').trim();
        if (rimborso === 'limite' && !importo) throw errore('manca l\'importo del limite');
        let forfait = o.forfait === undefined || o.forfait === null ? null : String(o.forfait).trim();
        if (forfait !== null) {
            if (forfait !== '' && !isFinite(numeroPerc(forfait))) throw errore('la percentuale delle spese forfettarie non è scritta bene: ' + forfait, true);
            if (forfait !== '' && numeroPerc(forfait) === 0) forfait = '';
            if (forfait !== '') forfait = forfait.replace('.', ',');
        }

        // ---- lettura del modello ----
        const originale = await apri(pdfjsLib, modello);
        const pagine = [];
        try { for (let n = 1; n <= originale.numPages; n++) pagine.push(await righeDellaPagina(originale, n)); }
        finally { try { await originale.destroy(); } catch (e) { /* non essenziale */ } }

        /* I capoversi da riscrivere. Ognuno: la pagina e le sue righe, la riga che da'
           carattere, corpo e margine sinistro (campione, x0), la larghezza fra i margini e
           "prepara", che con la misura dei testi dice quali blocchi di righe riscrivere:
           ogni blocco e' { da, a, nuove }, dove da..a sono le righe del modello da togliere
           e nuove quelle da scrivere al loro posto (non di piu'), ciascuna
           { pezzi: [{ testo, nero }], giustificata }. */
        const capoversi = [];

        if (rimborso !== 'lista') {
            const trovate = cercaClausola(pagine);
            if (!trovate.length) {
                throw errore('nel modello non trovo la clausola delle spese vive («… che verranno addebitate alla società nella stessa misura in cui sono sostenute.»)');
            }
            if (trovate.length > 1) throw errore('nel modello la clausola delle spese vive compare più di una volta (pagine ' + trovate.map(x => x.pagina).join(', ') + ')');
            const c = trovate[0];
            // l'ultima riga della clausola da' il carattere, il corpo e il margine sinistro
            c.campione = c.riga.pezzi[0];
            if (!uniforme(c.riga, c.campione)) throw errore('l\'ultima riga della clausola delle spese vive ha più caratteri o più corpi: non la so riscrivere');
            c.corpo = c.campione.corpo;
            c.x0 = c.riga.x0;
            // margine destro: dove arrivano le righe sopra (giustificate), che partono allo stesso margine
            const sopra = c.righe.slice(Math.max(0, c.indice - 3), c.indice).filter(r => Math.abs(r.x0 - c.x0) < 3);
            if (!sopra.length) throw errore('non riconosco il capoverso della clausola delle spese vive');
            c.larghezza = Math.max.apply(null, sopra.map(r => r.x1)) - c.x0;
            c.cosa = 'della clausola delle spese vive';
            c.prepara = misura => rimborso === 'limite' ? righeLimite(c, importo, misura) : righeSenzaRimborso(c, misura);
            capoversi.push(c);
        }

        let forfaitModello = '';
        if (forfait !== null || rimborso === 'nessuno') {
            const trovati = cercaForfait(pagine);
            if (trovati.length !== 1 && forfait !== null) {
                throw errore(trovati.length
                    ? 'nel modello il capoverso delle spese forfettarie compare più di una volta (pagine ' + trovati.map(x => x.pagina).join(', ') + ')'
                    : 'nel modello non trovo il capoverso delle spese forfettarie («Saranno addebitate alla società, inoltre, tutte le spese accessorie …, nella misura forfettaria del 5% degli onorari fatturati, nonché l’IVA.»)', true);
            }
            const f = trovati.length === 1 ? trovati[0] : null;
            const cambio = f ? ritocchiForfait(f, rimborso === 'nessuno', forfait) : null;
            if (f) forfaitModello = f.pezzi[5].replace('.', ',');
            if (cambio) {
                f.cambio = cambio;
                f.campione = f.righe[f.da].pezzi[0];
                f.corpo = f.campione.corpo;
                f.x0 = f.righe[f.da].x0;
                // margine destro: dove arrivano le righe giustificate del capoverso (tutte tranne
                // l'ultima); se ha una riga sola, le altre righe della pagina con lo stesso margine
                const piene = f.a > f.da ? f.righe.slice(f.da, f.a) : f.righe.filter(r => Math.abs(r.x0 - f.x0) < 3);
                f.larghezza = Math.max.apply(null, piene.map(r => r.x1)) - f.x0;
                f.cosa = 'del capoverso delle spese forfettarie';
                f.delForfait = true;
                f.prepara = misura => righeForfait(f, misura);
                capoversi.push(f);
            }
        }

        const comeArrivato = modello instanceof Uint8Array ? modello : new Uint8Array(modello);
        if (!capoversi.length) return { bytes: comeArrivato, cambiato: false, pagina: 0, testo: '', forfaitModello: forfaitModello };

        // ---- preparazione: caratteri, misure, righe nuove ----
        const pdf = await PDFLib.PDFDocument.load(new Uint8Array(modello));
        const F = PDFLib.StandardFonts;
        const incorporati = {};
        const carattere = async nome => incorporati[nome] || (incorporati[nome] = await pdf.embedFont(F[nome]));
        for (const c of capoversi) {
            const conGrazie = /serif/i.test(c.campione.famiglia) && !/sans/i.test(c.campione.famiglia);
            c.tondo = await carattere(conGrazie ? 'TimesRoman' : 'Helvetica');
            c.nero = rimborso === 'limite' && !c.delForfait ? await carattere(conGrazie ? 'TimesRomanBold' : 'HelveticaBold') : c.tondo;
            /* La larghezza di un testo COME VIENE SCRITTO: un carattere dopo l'altro, senza
               crenatura (widthOfTextAtSize sull'intero testo la conterebbe, ma drawText non la
               applica, e le righe giustificate non arriverebbero al margine). */
            c.misura = (testo, inNero) => {
                const con = inNero ? c.nero : c.tondo;
                let w = 0;
                try { for (const ch of testo) w += con.widthOfTextAtSize(ch, c.corpo); }
                catch (e) { throw errore('il testo ' + c.cosa + ' ha caratteri che non so riscrivere', c.delForfait); }
                return w;
            };
            c.blocchi = c.prepara(c.misura);
            c.blocchi.forEach(b => {
                if (b.nuove.length > b.a - b.da + 1) throw errore('il nuovo testo ' + c.cosa + ' non sta nelle righe del modello', c.delForfait);
                for (let k = b.da; k <= b.a; k++) {
                    if (!uniforme(c.righe[k], c.campione)) throw errore('il testo ' + c.cosa + ' ha più caratteri o più corpi: non lo so riscrivere', c.delForfait);
                }
                b.nuove.forEach(r => {
                    r.testo = r.pezzi.map(p => p.testo).join('');
                    if (!LEGGIBILE.test(r.testo)) throw errore('nel modello il testo ' + c.cosa + ' non si legge bene (ci sono segni non riconosciuti): non lo riscrivo', c.delForfait);
                    r.larghezza = r.pezzi.reduce((s, p) => s + c.misura(p.testo, p.nero), 0);
                    if (r.larghezza > c.larghezza + 0.5) throw errore('il nuovo testo ' + c.cosa + ' non sta fra i margini del modello', c.delForfait);
                });
            });
        }

        // ---- scrittura, una pagina alla volta ----
        const toccate = capoversi.map(c => c.pagina).filter((n, k, tutte) => tutte.indexOf(n) === k);
        toccate.forEach(numero => {
            const suQuesta = capoversi.filter(c => c.pagina === numero);
            const vecchie = [];
            suQuesta.forEach(c => c.blocchi.forEach(b => { for (let k = b.da; k <= b.a; k++) vecchie.push(c.righe[k]); }));
            if (!vecchie.length) return;
            const pagina = pdf.getPage(numero - 1);
            const tolta = togliRighe(leggiContenuto(PDFLib, pagina), vecchie);
            if (tolta.righeToccate !== vecchie.length) throw errore('non sono riuscito a togliere dal modello le righe da riscrivere (pagina ' + numero + ')', suQuesta.every(c => c.delForfait));
            scriviContenuto(PDFLib, pdf, pagina, tolta.testo);
            const tinta = tolta.colore || [0, 0, 0];
            const colore = PDFLib.rgb(tinta[0], tinta[1], tinta[2]);
            suQuesta.forEach(c => {
                const spazio = c.misura(' ', false);
                c.blocchi.forEach(b => b.nuove.forEach((r, k) => {
                    const y = c.righe[b.da + k].y;
                    let x = c.x0;
                    const parole = r.testo.split(' ');
                    const vuoto = parole.length > 1 ? (c.larghezza - (r.larghezza - spazio * (parole.length - 1))) / (parole.length - 1) : 0;
                    if (r.giustificata && r.pezzi.length === 1 && !r.pezzi[0].nero && parole.length > 1 && vuoto <= spazio * 3) {
                        // riga giustificata: una parola alla volta, con il vuoto che porta l'ultima al margine
                        parole.forEach((parola, n) => {
                            const ultima = n === parole.length - 1;
                            pagina.drawText(ultima ? parola : parola + ' ', { x: x, y: y, size: c.corpo, font: c.tondo, color: colore });
                            x += c.misura(parola, false) + vuoto;
                        });
                    } else {
                        r.pezzi.forEach(p => {
                            pagina.drawText(p.testo, { x: x, y: y, size: c.corpo, font: p.nero ? c.nero : c.tondo, color: colore });
                            x += c.misura(p.testo, p.nero);
                        });
                    }
                }));
            });
        });
        const bytes = await pdf.save();

        // ---- controllo: le pagine rilette devono essere quelle di prima, tranne le righe riscritte ----
        const nuovo = await apri(pdfjsLib, bytes);
        try {
            if (nuovo.numPages !== pagine.length) throw errore('dopo aver riscritto le clausole delle spese il modello non ha più le sue pagine');
            for (const numero of toccate) {
                const righe = pagine[numero - 1];
                const attese = righe.map(r => ({ y: r.y, testo: r.testo }));
                capoversi.filter(c => c.pagina === numero).forEach(c => c.blocchi.forEach(b => {
                    for (let k = b.da; k <= b.a; k++) attese[k] = k - b.da < b.nuove.length ? { y: righe[k].y, testo: b.nuove[k - b.da].testo } : null;
                }));
                const previste = attese.filter(Boolean);
                const dopo = await righeDellaPagina(nuovo, numero);
                const uguali = dopo.length === previste.length && dopo.every((r, i) =>
                    Math.abs(r.y - previste[i].y) <= TOLLERANZA_RIGA && senzaSpazi(r.testo) === senzaSpazi(previste[i].testo));
                if (!uguali) throw errore('dopo aver riscritto le clausole delle spese la pagina ' + numero + ' del modello non è più quella attesa');
            }
        } finally { try { await nuovo.destroy(); } catch (e) { /* non essenziale */ } }

        const testo = [];
        capoversi.forEach(c => c.blocchi.forEach(b => b.nuove.forEach(r => testo.push(r.testo))));
        return { bytes: bytes, cambiato: true, pagina: capoversi[0].pagina, testo: testo.join(' '), forfaitModello: forfaitModello };
    }

    // le due versioni, da sole (il capoverso delle spese forfettarie resta quello del modello)
    async function scriviLimite(PDFLib, pdfjsLib, modello, opzioni) {
        const esito = await scrivi(PDFLib, pdfjsLib, modello, { rimborso: 'limite', importo: opzioni && opzioni.importo });
        return { bytes: esito.bytes, pagina: esito.pagina, frase: esito.testo };
    }
    function scriviSenzaRimborso(PDFLib, pdfjsLib, modello) {
        return scrivi(PDFLib, pdfjsLib, modello, { rimborso: 'nessuno' });
    }

    const api = { scrivi: scrivi, delPerc: delPerc, scriviLimite: scriviLimite, scriviSenzaRimborso: scriviSenzaRimborso, testiDelFlusso: testiDelFlusso, FRASE: FRASE, SENZA_RIMBORSO: SENZA_RIMBORSO, FORFAIT: FORFAIT, SOLO_IVA: SOLO_IVA };
    radice.RV_MANDATO_SPESE = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
