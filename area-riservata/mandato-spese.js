/* ============================================================
   LE VERSIONI DEI MANDATI: RIMBORSO DELLE SPESE VIVE
   ------------------------------------------------------------
   Ogni mandato ha tre versioni, che differiscono solo nella
   clausola delle spese vive ("Altre spese e modalita' di
   fatturazione"). Nel modello di sempre la clausola dice:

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

   e nel capoverso che segue ("Saranno addebitate alla societa',
   inoltre, tutte le spese accessorie ...") "inoltre" diventa
   "invece".

   Qui le due versioni si RICAVANO dal modello di sempre, senza
   che lo studio debba preparare e caricare altri PDF: le righe
   da cambiare vengono tolte dalla pagina (tolte davvero, non
   coperte) e riscritte nello stesso punto, con lo stesso corpo e
   fra gli stessi margini. Il resto del modello non si tocca:
   campi, pagine e impaginazione restano quelli.

   Il nuovo testo non si scrive a mano: si ottiene dal testo del
   modello con i ritocchi di SENZA_RIMBORSO e di FRASE, qui sotto.
   Cosi' restano le parole del modello ("alla societa'").

   Se un domani il modello cambia e la clausola non si trova,
   compare due volte, non e' piu' quella attesa o il nuovo testo
   non ci sta, le funzioni si fermano con un errore che dice che
   cosa non va (clausolaSpese = true).

   Prima di restituire il PDF c'e' un controllo: la pagina viene
   riletta e confrontata riga per riga con quella del modello.
   Devono essere cambiate solo le righe riscritte, e devono dire
   esattamente il testo atteso; altrimenti errore.

   Le stesse frasi, per gli Enti del Terzo Settore, stanno in
   mandato-ets.js.

   Lo carica app.js solo quando serve. Servono pdf-lib e pdf.js.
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
    // ... e alla prima riga del capoverso che segue, se e' quella delle spese accessorie
    const SEGUE = { cerca: /^(Saranno addebitate .{3,40}?), inoltre, /, metti: '$1, invece, ' };

    /* Il testo che si riscrive viene in parte dal modello: deve essere fatto di lettere,
       cifre e punteggiatura. Se il PDF e' codificato male (una "a" accentata letta come
       un altro segno) si finirebbe per scrivere quel segno: meglio fermarsi. */
    const LEGGIBILE = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9 .,;:!?'’‘"“”«»()\-–%\/&°€]*$/;

    const TOLLERANZA_RIGA = 0.75;   // punti: due pezzi di testo stanno sulla stessa riga
    const TOLLERANZA_X = 1.5;       // punti: margine intorno alla riga da togliere

    function errore(msg) {
        const e = new Error(msg);
        e.clausolaSpese = true;     // app.js lo riconosce e spiega come rimediare
        return e;
    }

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

    /* Cerca in tutto il modello la riga con cui finisce la clausola delle spese vive: la
       riga che termina con "sostenute." e che, letta di seguito a quelle sopra, chiude la
       frase "... nella stessa misura in cui sono sostenute.". Deve essercene una sola. */
    async function cercaClausola(doc) {
        const fine = senzaSpazi(FINE_CLAUSOLA);
        const trovate = [];
        for (let n = 1; n <= doc.numPages; n++) {
            const righe = await righeDellaPagina(doc, n);
            righe.forEach((riga, i) => {
                if (!/sostenute\.$/i.test(riga.testo)) return;
                const sopra = righe.slice(Math.max(0, i - 3), i).map(r => r.testo).join(' ');
                if (!senzaSpazi(sopra + ' ' + riga.testo).endsWith(fine)) return;
                trovate.push({ pagina: n, indice: i, riga: riga, righe: righe });
            });
        }
        return trovate;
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
            if (riga && misura(prova, false) > larghezza) { righe.push(riga); riga = parola; }
            else riga = prova;
        });
        if (riga) righe.push(riga);
        return righe;
    }

    /* Il lavoro comune alle due versioni. "prepara" riceve la clausola trovata nel modello
       e i caratteri, e dice quali blocchi di righe riscrivere: ogni blocco e'
       { da, a, nuove }, dove da..a sono le righe del modello da togliere e nuove quelle da
       scrivere al loro posto (non di piu'), ciascuna { pezzi: [{ testo, nero }], giustificata }. */
    async function riscrivi(PDFLib, pdfjsLib, modello, prepara) {
        const originale = await apri(pdfjsLib, modello);
        let trovate, pagineModello;
        try {
            pagineModello = originale.numPages;
            trovate = await cercaClausola(originale);
        } finally { try { await originale.destroy(); } catch (e) { /* non essenziale */ } }
        if (!trovate.length) {
            throw errore('nel modello non trovo la clausola delle spese vive («… che verranno addebitate alla società nella stessa misura in cui sono sostenute.»)');
        }
        if (trovate.length > 1) throw errore('nel modello la clausola delle spese vive compare più di una volta (pagine ' + trovate.map(x => x.pagina).join(', ') + ')');
        const { pagina: numero, indice, riga, righe } = trovate[0];

        // l'ultima riga della clausola da' il carattere, il corpo e il margine sinistro
        const campione = riga.pezzi[0];
        if (!uniforme(riga, campione)) throw errore('l\'ultima riga della clausola delle spese vive ha più caratteri o più corpi: non la so riscrivere');
        const corpo = campione.corpo;
        // margine destro: dove arrivano le righe sopra (giustificate), che partono allo stesso margine
        const sopra = righe.slice(Math.max(0, indice - 3), indice).filter(r => Math.abs(r.x0 - riga.x0) < 3);
        if (!sopra.length) throw errore('non riconosco il capoverso della clausola delle spese vive');
        const margineDestro = Math.max.apply(null, sopra.map(r => r.x1));
        const larghezza = margineDestro - riga.x0;

        const pdf = await PDFLib.PDFDocument.load(new Uint8Array(modello));
        const conGrazie = /serif/i.test(campione.famiglia) && !/sans/i.test(campione.famiglia);
        const F = PDFLib.StandardFonts;
        const tondo = await pdf.embedFont(conGrazie ? F.TimesRoman : F.Helvetica);
        const nero = await pdf.embedFont(conGrazie ? F.TimesRomanBold : F.HelveticaBold);
        /* La larghezza di un testo COME VIENE SCRITTO: un carattere dopo l'altro, senza
           crenatura (widthOfTextAtSize sull'intero testo la conterebbe, ma drawText non la
           applica, e le righe giustificate non arriverebbero al margine). */
        const misura = (testo, inNero) => {
            const carattere = inNero ? nero : tondo;
            let w = 0;
            try { for (const ch of testo) w += carattere.widthOfTextAtSize(ch, corpo); }
            catch (e) { throw errore('la clausola delle spese vive ha caratteri che non so riscrivere'); }
            return w;
        };

        const blocchi = prepara({ righe, indice, riga, campione, corpo, larghezza, margineDestro, misura });
        const vecchie = [];
        blocchi.forEach(b => {
            if (b.nuove.length > b.a - b.da + 1) throw errore('il nuovo testo della clausola delle spese vive non sta nelle righe del modello');
            for (let k = b.da; k <= b.a; k++) {
                if (!uniforme(righe[k], campione)) throw errore('la clausola delle spese vive ha più caratteri o più corpi: non la so riscrivere');
                vecchie.push(righe[k]);
            }
            b.nuove.forEach(r => {
                r.testo = r.pezzi.map(p => p.testo).join('');
                if (!LEGGIBILE.test(r.testo)) throw errore('nel modello il testo della clausola delle spese vive non si legge bene (ci sono segni non riconosciuti): non lo riscrivo');
                r.larghezza = r.pezzi.reduce((s, p) => s + misura(p.testo, p.nero), 0);
                if (r.larghezza > larghezza + 0.5) throw errore('il nuovo testo della clausola delle spese vive non sta fra i margini del modello');
            });
        });

        const pagina = pdf.getPage(numero - 1);
        const tolta = togliRighe(leggiContenuto(PDFLib, pagina), vecchie);
        if (tolta.righeToccate !== vecchie.length) throw errore('non sono riuscito a togliere dal modello le righe della clausola delle spese vive');
        scriviContenuto(PDFLib, pdf, pagina, tolta.testo);
        const c = tolta.colore || [0, 0, 0];
        const colore = PDFLib.rgb(c[0], c[1], c[2]);
        const spazio = misura(' ', false);
        blocchi.forEach(b => b.nuove.forEach((r, k) => {
            const y = righe[b.da + k].y;
            let x = riga.x0;
            const parole = r.testo.split(' ');
            const vuoto = parole.length > 1 ? (larghezza - (r.larghezza - spazio * (parole.length - 1))) / (parole.length - 1) : 0;
            if (r.giustificata && r.pezzi.length === 1 && !r.pezzi[0].nero && parole.length > 1 && vuoto <= spazio * 3) {
                // riga giustificata: una parola alla volta, con il vuoto che porta l'ultima al margine
                parole.forEach((parola, n) => {
                    const ultima = n === parole.length - 1;
                    pagina.drawText(ultima ? parola : parola + ' ', { x: x, y: y, size: corpo, font: tondo, color: colore });
                    x += misura(parola, false) + vuoto;
                });
            } else {
                r.pezzi.forEach(p => {
                    pagina.drawText(p.testo, { x: x, y: y, size: corpo, font: p.nero ? nero : tondo, color: colore });
                    x += misura(p.testo, p.nero);
                });
            }
        }));
        const bytes = await pdf.save();

        // controllo: la pagina riletta deve essere quella di prima, tranne le righe riscritte
        const attese = righe.map(r => ({ y: r.y, testo: r.testo }));
        blocchi.forEach(b => {
            for (let k = b.da; k <= b.a; k++) attese[k] = k - b.da < b.nuove.length ? { y: righe[k].y, testo: b.nuove[k - b.da].testo } : null;
        });
        const previste = attese.filter(Boolean);
        const nuovo = await apri(pdfjsLib, bytes);
        let dopo, pagineDopo;
        try { pagineDopo = nuovo.numPages; dopo = await righeDellaPagina(nuovo, numero); }
        finally { try { await nuovo.destroy(); } catch (e) { /* non essenziale */ } }
        const uguali = pagineDopo === pagineModello && dopo.length === previste.length && dopo.every((r, i) =>
            Math.abs(r.y - previste[i].y) <= TOLLERANZA_RIGA && senzaSpazi(r.testo) === senzaSpazi(previste[i].testo));
        if (!uguali) throw errore('dopo aver riscritto la clausola delle spese vive la pagina ' + numero + ' del modello non è più quella attesa');

        const testo = [];
        blocchi.forEach(b => b.nuove.forEach(r => testo.push(r.testo)));
        return { bytes: bytes, pagina: numero, testo: testo.join(' ') };
    }

    /* SECONDA VERSIONE. Dal modello di sempre (i byte del PDF) ricava quello con il limite
       annuo del rimborso spese gia' scritto nella clausola. importo e' il testo dell'importo,
       gia' formattato ("1500", "12.000", "1500,50"). Restituisce { bytes, pagina, frase }.
       Se non ci riesce lancia un errore con clausolaSpese = true che dice perche'. */
    async function scriviLimite(PDFLib, pdfjsLib, modello, opzioni) {
        const importo = String((opzioni && opzioni.importo) || '').trim();
        if (!importo) throw errore('manca l\'importo del limite');
        const esito = await riscrivi(PDFLib, pdfjsLib, modello, ({ indice, riga, larghezza, misura }) => {
            const pezzi = [
                { testo: riga.testo.replace(/\.$/, '') + FRASE.prima, nero: false },
                { testo: FRASE.importo.replace('{importo}', importo), nero: true },
                { testo: FRASE.dopo, nero: false }
            ];
            if (pezzi.reduce((s, p) => s + misura(p.testo, p.nero), 0) > larghezza + 0.5) {
                throw errore('sull\'ultima riga della clausola delle spese vive non c\'è spazio per il limite');
            }
            return [{ da: indice, a: indice, nuove: [{ pezzi: pezzi, giustificata: false }] }];
        });
        return { bytes: esito.bytes, pagina: esito.pagina, frase: esito.testo };
    }

    /* TERZA VERSIONE. Dal modello di sempre ricava quello senza rimborso delle spese vive:
       riscrive il capoverso della clausola (le spese sono comprese nei corrispettivi e non
       vengono addebitate) e, nel capoverso che segue, cambia "inoltre" in "invece".
       Restituisce { bytes, pagina, testo }. Errori come scriviLimite. */
    async function scriviSenzaRimborso(PDFLib, pdfjsLib, modello) {
        return riscrivi(PDFLib, pdfjsLib, modello, ({ righe, indice, riga, corpo, larghezza, margineDestro, misura }) => {
            // il capoverso: dall'ultima riga si risale fin dove comincia ("I corrispettivi sopra indicati ...")
            let inizio = indice;
            while (inizio > 0 && !INIZIO_CLAUSOLA.test(righe[inizio].testo)) {
                const su = righe[inizio - 1];
                const stessoCapoverso = Math.abs(su.x0 - riga.x0) < 3 && su.y - righe[inizio].y < corpo * 1.6 && indice - inizio < 8;
                if (!stessoCapoverso) break;
                inizio--;
            }
            if (!INIZIO_CLAUSOLA.test(righe[inizio].testo)) throw errore('non trovo l\'inizio del capoverso della clausola delle spese vive («I corrispettivi sopra indicati …»)');
            let testo = righe.slice(inizio, indice + 1).map(r => r.testo).join(' ');
            SENZA_RIMBORSO.forEach(r => {
                if (!r.cerca.test(testo)) throw errore('la clausola delle spese vive del modello non è scritta come quella attesa: non la so cambiare');
                testo = testo.replace(r.cerca, r.metti);
            });
            const nuove = aCapo(testo, misura, larghezza);
            const blocchi = [{
                da: inizio, a: indice,
                nuove: nuove.map((t, k) => ({ pezzi: [{ testo: t, nero: false }], giustificata: k < nuove.length - 1 }))
            }];
            // il capoverso che segue: "Saranno addebitate alla societa', inoltre, ..." -> "invece"
            const segue = righe[indice + 1];
            if (segue && Math.abs(segue.x0 - riga.x0) < 3 && riga.y - segue.y < corpo * 3 && SEGUE.cerca.test(segue.testo)) {
                blocchi.push({
                    da: indice + 1, a: indice + 1,
                    nuove: [{ pezzi: [{ testo: segue.testo.replace(SEGUE.cerca, SEGUE.metti), nero: false }], giustificata: segue.x1 > margineDestro - 3 }]
                });
            }
            return blocchi;
        });
    }

    const api = { scriviLimite: scriviLimite, scriviSenzaRimborso: scriviSenzaRimborso, testiDelFlusso: testiDelFlusso, FRASE: FRASE, SENZA_RIMBORSO: SENZA_RIMBORSO };
    radice.RV_MANDATO_SPESE = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
