/* ============================================================
   SECONDA VERSIONE DEI MANDATI: RIMBORSO SPESE CON LIMITE ANNUO
   ------------------------------------------------------------
   Ogni mandato ha due versioni, che differiscono solo nella
   clausola delle spese vive ("Altre spese e modalita' di
   fatturazione"). Nel modello di sempre la clausola finisce cosi':

       ... che verranno addebitate alla societa' nella stessa
       misura in cui sono
       sostenute.

   Nella seconda versione l'ultima riga diventa:

       sostenute, entro il limite massimo di euro 1500 per
       ciascun esercizio.

   Qui la seconda versione si RICAVA dal modello di sempre, senza
   che lo studio debba preparare e caricare un altro PDF: l'ultima
   riga della clausola viene tolta dalla pagina (tolta davvero,
   non coperta) e riscritta con il limite, nello stesso punto e
   con lo stesso corpo. Il resto del modello non si tocca: campi,
   pagine e impaginazione restano quelli.

   Funziona perche' nel modello l'ultima riga della clausola e'
   corta e il limite ci sta. Se un domani il modello cambia e non
   ci sta piu', o la clausola non si trova, o compare due volte,
   scriviLimite() si ferma con un errore che dice che cosa non va:
   in quel caso lo studio carica il modello della seconda versione
   in "Dati e backup > Modelli PDF" (con il campo RimborsoSpese).

   Prima di restituire il PDF c'e' un controllo: la pagina viene
   riletta e confrontata riga per riga con quella del modello. Deve
   essere cambiata solo l'ultima riga della clausola, e deve dire
   esattamente la frase attesa; altrimenti errore.

   Il testo della frase sta in FRASE, qui sotto. La stessa frase,
   per gli Enti del Terzo Settore, sta in mandato-ets.js.

   Lo carica app.js solo quando serve (stampa di un mandato con il
   limite, se manca il modello dedicato). Servono pdf-lib e pdf.js.
   ============================================================ */
(function (radice) {
    'use strict';

    // come finisce la clausola nel modello di sempre (si confronta senza spazi e senza maiuscole)
    const FINE_CLAUSOLA = 'nella stessa misura in cui sono sostenute.';
    // la frase della seconda versione: al posto del punto finale va " entro il limite ... esercizio."
    const FRASE = { prima: ', entro il limite massimo di ', importo: 'euro {importo}', dopo: ' per ciascun esercizio.' };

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

    /* Toglie dal flusso i testi che stanno sulla riga indicata (stessa altezza, partenza
       dentro la riga). Un testo che segue subito un altro senza riposizionarsi sta sulla
       stessa riga di quello: se il primo va tolto, va tolto anche lui. */
    function togliRiga(t, riga) {
        const testi = testiDelFlusso(t);
        let precedenteTolto = false, colore = null, tolti = 0;
        const daTogliere = [];
        testi.forEach(x => {
            const stessaAltezza = Math.abs(x.y - riga.y) <= TOLLERANZA_RIGA;
            const togli = stessaAltezza && (x.certo
                ? x.x >= riga.x0 - TOLLERANZA_X && x.x <= riga.x1 + TOLLERANZA_X
                : precedenteTolto);
            if (togli) { daTogliere.push(x); if (!tolti) colore = x.colore; tolti++; }
            precedenteTolto = togli;
        });
        let nuovo = t;
        daTogliere.reverse().forEach(x => {
            // ' e " vanno anche a capo: resta l'andata a capo, il testo no
            const resta = x.op === '\'' || x.op === '"' ? ' T* ' : ' ';
            nuovo = nuovo.slice(0, x.da) + resta + nuovo.slice(x.a);
        });
        return { testo: nuovo, tolti: tolti, colore: colore };
    }

    /* ---------- la seconda versione ---------- */

    /* Dal modello di sempre (i byte del PDF) ricava quello con il limite annuo del rimborso
       spese gia' scritto nella clausola. importo e' il testo dell'importo, gia' formattato
       ("1500", "12.000", "1500,50"). Restituisce { bytes, pagina, frase }. Se non ci riesce
       lancia un errore con clausolaSpese = true e un messaggio che dice perche'. */
    async function scriviLimite(PDFLib, pdfjsLib, modello, opzioni) {
        const importo = String((opzioni && opzioni.importo) || '').trim();
        if (!importo) throw errore('manca l\'importo del limite');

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

        // l'ultima riga della clausola: un solo carattere, un solo corpo, scritta dritta
        const p0 = riga.pezzi[0];
        const uniforme = riga.pezzi.every(p => p.dritto && p.carattere === p0.carattere && Math.abs(p.corpo - p0.corpo) < 0.05);
        if (!uniforme) throw errore('l\'ultima riga della clausola delle spese vive ha più caratteri o più corpi: non la so riscrivere');
        const corpo = p0.corpo;
        // margine destro: dove arrivano le righe sopra (giustificate), che partono allo stesso margine
        const sopra = righe.slice(Math.max(0, indice - 3), indice).filter(r => Math.abs(r.x0 - riga.x0) < 3);
        if (!sopra.length) throw errore('non riconosco il capoverso della clausola delle spese vive');
        const margineDestro = Math.max.apply(null, sopra.map(r => r.x1));

        const pdf = await PDFLib.PDFDocument.load(new Uint8Array(modello));
        const conGrazie = /serif/i.test(p0.famiglia) && !/sans/i.test(p0.famiglia);
        const F = PDFLib.StandardFonts;
        const tondo = await pdf.embedFont(conGrazie ? F.TimesRoman : F.Helvetica);
        const nero = await pdf.embedFont(conGrazie ? F.TimesRomanBold : F.HelveticaBold);
        const pezzi = [
            { testo: riga.testo.replace(/\.$/, '') + FRASE.prima, carattere: tondo },
            { testo: FRASE.importo.replace('{importo}', importo), carattere: nero },
            { testo: FRASE.dopo, carattere: tondo }
        ];
        const frase = pezzi.map(p => p.testo).join('');
        let larghezza = 0;
        try { pezzi.forEach(p => { p.larghezza = p.carattere.widthOfTextAtSize(p.testo, corpo); larghezza += p.larghezza; }); }
        catch (e) { throw errore('l\'ultima riga della clausola delle spese vive ha caratteri che non so riscrivere'); }
        if (riga.x0 + larghezza > margineDestro + 0.5) {
            throw errore('sull\'ultima riga della clausola delle spese vive non c\'è spazio per il limite');
        }

        const pagina = pdf.getPage(numero - 1);
        const tolta = togliRiga(leggiContenuto(PDFLib, pagina), riga);
        if (!tolta.tolti) throw errore('non sono riuscito a togliere dal modello l\'ultima riga della clausola delle spese vive');
        scriviContenuto(PDFLib, pdf, pagina, tolta.testo);
        const c = tolta.colore || [0, 0, 0];
        let x = riga.x0;
        pezzi.forEach(p => {
            pagina.drawText(p.testo, { x: x, y: riga.y, size: corpo, font: p.carattere, color: PDFLib.rgb(c[0], c[1], c[2]) });
            x += p.larghezza;
        });
        const bytes = await pdf.save();

        // controllo: la pagina riletta deve essere quella di prima, tranne l'ultima riga della clausola
        const nuovo = await apri(pdfjsLib, bytes);
        let dopo, pagineDopo;
        try { pagineDopo = nuovo.numPages; dopo = await righeDellaPagina(nuovo, numero); }
        finally { try { await nuovo.destroy(); } catch (e) { /* non essenziale */ } }
        const uguali = pagineDopo === pagineModello && dopo.length === righe.length && dopo.every((r, i) =>
            Math.abs(r.y - righe[i].y) <= TOLLERANZA_RIGA
            && senzaSpazi(r.testo) === senzaSpazi(i === indice ? frase : righe[i].testo));
        if (!uguali) throw errore('dopo aver scritto il limite la pagina ' + numero + ' del modello non è più quella attesa');

        return { bytes: bytes, pagina: numero, frase: frase };
    }

    const api = { scriviLimite: scriviLimite, testiDelFlusso: testiDelFlusso, FRASE: FRASE };
    radice.RV_MANDATO_SPESE = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
