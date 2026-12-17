/* ============================================================
   Circolarizzazioni via PEC: l'autorizzazione della società
   ------------------------------------------------------------
   Con la nuova procedura il cliente non firma piu' le singole
   lettere: firma UNA lettera di autorizzazione, con cui la
   societa' fa proprie le richieste di conferma, ci autorizza a
   inviarle a suo nome e autorizza i destinatari a rispondere
   direttamente al revisore. Il portale allega quel PDF, sempre lo
   stesso, a ogni PEC dell'incarico: al primo invio e ai solleciti.

   Vale per TUTTI gli incarichi, senza niente da attivare, ed e'
   OBBLIGATORIA: le PEC partono solo con l'autorizzazione della
   societa' verificata ("nessun invio senza autorizzazione firmata e
   poteri verificati"). Unica eccezione: l'incarico in cui equity
   partner, responsabili della qualita' o l'amministratore tolgono
   "Allega l'autorizzazione alla PEC" (allega): li' le lettere partono
   come prima, firmate dalla societa'.
     - Chi lavora sull'incarico carica il PDF quando la societa' lo
       restituisce firmato, con la data, il firmatario e il suo ruolo
       (legale rappresentante o procuratore);
     - qualcuno del team spunta "poteri del firmatario verificati";
     - senza autorizzazione, o finche' non e' verificata, le lettere
       dell'incarico non si preparano; quelle "a cura di altri" (che
       non partono dal portale) si registrano lo stesso;
     - se la verifica viene tolta, le PEC gia' in programma con quella
       autorizzazione aspettano in coda finche' non e' verificata di
       nuovo (lib/circ-giro.js).
   Le lettere preparate prima di questa regola, senza autorizzazione,
   finiscono il loro giro (solleciti compresi) come sono nate.
   Ogni lettera si FISSA l'autorizzazione con cui e' nata (come il
   committente e le copie): i solleciti allegano la stessa, anche se
   poi l'autorizzazione dell'incarico viene sostituita o tolta.
   Per questo i file non si cancellano mai: una sostituita o tolta
   resta, per le lettere che la portano e per le carte di lavoro.

   DOVE STA
     circAutorizzazioni/<id>          una per ogni PDF caricato
       { incaricoId, cliente, nome, byte, pezzi, sha256, data,
         firmatario, ruolo, pec (della societa', in copia), stato (caricamento | pronta |
         sostituita | tolta), caricata { il, da, nome },
         poteri { il, da, nome } | null }
     circAutorizzazioni/<id>/pezzi/<n> il PDF a pezzi (come le lettere)
     meta/circolarizzazioni
       autorizzazioni { <incarico>: breve(...) | null }  quella in uso
       autorizzazioneEsclusa { <incarico>: { il, da, nome } | null }
                      gli incarichi in cui NON si allega (di base si')
   Come le altre raccolte delle circolarizzazioni, dal browser non si
   legge e non si scrive: passa tutto dal servizio.
   ============================================================ */
'use strict';

const crypto = require('crypto');
const C = require('./circ-comune');

const RACCOLTA = 'circAutorizzazioni', PEZZI = 'pezzi';
const RUOLI = { legale: 'legale rappresentante', procuratore: 'procuratore' };

function docImpostazioni(db) { return db.collection('meta').doc('circolarizzazioni'); }
function no(stato, msg) { return { ok: false, stato: stato, msg: msg }; }
function nomePezzo(n) { return ('000' + n).slice(-4); }
function buffer(v) { return Buffer.isBuffer(v) ? v : Buffer.from(v && v.toUint8Array ? v.toUint8Array() : (v || [])); }
function timbro(prof) { return { il: Date.now(), da: String(prof.email || ''), nome: String(prof.nome || prof.email || '') }; }

/* L'autorizzazione come la vedono l'area riservata e le lettere. */
function breve(x) {
    if (!x || typeof x !== 'object' || !x.id) return null;
    const t = v => v && typeof v === 'object' ? { il: Number(v.il) || 0, da: String(v.da || ''), nome: String(v.nome || v.da || '') } : null;
    return {
        id: String(x.id), nome: String(x.nome || ''), byte: Number(x.byte) || 0, pezzi: Number(x.pezzi) || 0, sha256: String(x.sha256 || ''),
        data: String(x.data || ''), firmatario: String(x.firmatario || ''), ruolo: RUOLI[x.ruolo] ? x.ruolo : 'legale',
        // la PEC della societa': va in copia di ogni PEC che parte per suo conto
        pec: C.EMAIL_RE.test(String(x.pec || '')) ? String(x.pec).toLowerCase() : '',
        caricata: t(x.caricata), poteri: t(x.poteri)
    };
}
/* Chi ha firmato, in parole: "Mario Rossi, legale rappresentante". */
function firmaDetta(a) { return a ? a.firmatario + ', ' + (RUOLI[a.ruolo] || RUOLI.legale) : ''; }
/* L'autorizzazione in una riga, per il registro. */
function detta(a) {
    if (!a) return 'nessuna';
    return '«' + a.nome + '» del ' + C.dataBreve(a.data) + ', firmata da ' + firmaDetta(a) + (a.pec ? '; società in copia: ' + a.pec : '') + (a.poteri ? '; poteri verificati da ' + a.poteri.nome : '; poteri non ancora verificati');
}

/* Dalle impostazioni: quella in uso e gli incarichi in cui non si allega. */
function daImpostazioni(d) {
    const correnti = {}, escluse = {};
    Object.keys((d && d.autorizzazioni) || {}).forEach(k => {
        const x = breve(d.autorizzazioni[k]);
        if (x) correnti[k] = x;
    });
    Object.keys((d && d.autorizzazioneEsclusa) || {}).forEach(k => {
        const x = d.autorizzazioneEsclusa[k];
        if (x && typeof x === 'object') escluse[k] = { il: Number(x.il) || 0, da: String(x.da || ''), nome: String(x.nome || x.da || '') };
    });
    return { correnti: correnti, escluse: escluse };
}

/* "Allega l'autorizzazione alla PEC": di base si'. La toglie (o la rimette)
   solo chi decide come partono le PEC dell'incarico (api: decide). Spenta, le
   lettere nuove partono senza autorizzazione, come prima: con la lettera
   firmata dalla societa'. Quelle gia' preparate restano come sono. Torna
   { ok, prima, dopo } (vero = si allega). */
async function allega(db, incaricoId, si, prof) {
    incaricoId = String(incaricoId || '');
    if (!incaricoId) return no(400, 'Incarico non indicato.');
    const imp = docImpostazioni(db);
    const s = await imp.get();
    const prima = !((s.exists ? (s.data() || {}) : {}).autorizzazioneEsclusa || {})[incaricoId];
    const dopo = si === true;
    if (prima !== dopo) await imp.set({ autorizzazioneEsclusa: { [incaricoId]: dopo ? null : timbro(prof) }, aggiornato: Date.now(), da: prof.firma || prof.email }, { merge: true });
    return { ok: true, prima: prima, dopo: dopo };
}

/* Un'autorizzazione nuova: prima la scheda, poi il PDF a pezzi. Diventa
   quella in uso solo quando il file e' arrivato intero ed e' un PDF. */
async function nuova(db, prof, inc, b) {
    b = b || {};
    const dimensione = Math.round(Number(b.dimensione) || 0);
    if (!(dimensione > 0)) return no(400, 'Il PDF dell\'autorizzazione è vuoto.');
    if (dimensione > C.LIMITI.pdfMaxByte) return no(413, 'Il PDF dell\'autorizzazione supera ' + C.megabyte(C.LIMITI.pdfMaxByte) + ': riducilo (per esempio con una scansione in bianco e nero a 150 dpi).');
    const data = String(b.data || '');
    if (!C.giornoValido(data)) return no(400, 'Indica la data dell\'autorizzazione.');
    if (data > C.giornoRoma()) return no(400, 'La data dell\'autorizzazione non può essere nel futuro.');
    const firmatario = C.unaRiga(b.firmatario, 120);
    if (firmatario.length < 3) return no(400, 'Indica chi ha firmato l\'autorizzazione (nome e cognome).');
    const ruolo = String(b.ruolo || '');
    if (!RUOLI[ruolo]) return no(400, 'Indica se ha firmato il legale rappresentante o un procuratore.');
    const pec = C.unaRiga(b.pec, 200).toLowerCase();
    if (!C.EMAIL_RE.test(pec)) return no(400, 'Indica la PEC della società: va in copia di ogni PEC che parte per suo conto.');
    const rif = db.collection(RACCOLTA).doc();
    const pezzi = Math.ceil(dimensione / C.LIMITI.pezzoByte);
    await rif.set({
        incaricoId: String(inc.id), cliente: String(inc.cliente || ''),
        nome: C.nomeFile(b.nome || 'autorizzazione'), byte: dimensione, pezzi: pezzi, sha256: '',
        data: data, firmatario: firmatario, ruolo: ruolo, pec: pec, stato: 'caricamento',
        caricata: timbro(prof), poteri: null
    });
    return { ok: true, id: rif.id, pezzi: pezzi, pezzoByte: C.LIMITI.pezzoByte };
}
async function intero(rif, pezzi, byte) {
    const parti = [];
    for (let n = 0; n < pezzi; n++) {
        const s = await rif.collection(PEZZI).doc(nomePezzo(n)).get();
        if (!s.exists) return null;
        parti.push(buffer((s.data() || {}).dati));
    }
    const tutto = Buffer.concat(parti);
    return tutto.length === byte ? tutto : null;
}
/* Un pezzo del PDF. Con l'ultimo il file si ricompone, si controlla che sia
   un PDF e diventa l'autorizzazione in uso dell'incarico (quella di prima,
   se c'era, resta salvata come "sostituita"). Torna anche { prima, dopo }. */
async function pezzo(db, prof, inc, id, n, base64) {
    const rif = db.collection(RACCOLTA).doc(String(id || ''));
    const s = await rif.get();
    const a = s.exists ? (s.data() || {}) : null;
    if (!a || a.incaricoId !== String(inc.id)) return no(404, 'Autorizzazione non trovata.');
    if (a.stato !== 'caricamento') return no(409, 'Questa autorizzazione è già stata caricata.');
    if (String((a.caricata || {}).da) !== String(prof.email)) return no(403, 'Il PDF va caricato da chi ha iniziato il caricamento.');
    n = Math.round(Number(n));
    if (!(n >= 0 && n < a.pezzi)) return no(400, 'Pezzo del PDF non valido.');
    let buf;
    try { buf = Buffer.from(String(base64 || ''), 'base64'); } catch (_) { buf = Buffer.alloc(0); }
    const atteso = n === a.pezzi - 1 ? a.byte - C.LIMITI.pezzoByte * (a.pezzi - 1) : C.LIMITI.pezzoByte;
    if (buf.length !== atteso) return no(400, 'Il PDF è arrivato incompleto: riprova.');
    if (n === 0 && buf.slice(0, 1024).indexOf('%PDF-') < 0) {
        await rif.delete();
        return no(400, 'Il file "' + a.nome + '" non è un PDF: salva l\'autorizzazione in PDF e riprova.');
    }
    await rif.collection(PEZZI).doc(nomePezzo(n)).set({ dati: buf });
    if (n < a.pezzi - 1) return { ok: true, completo: false };

    const tutto = await intero(rif, a.pezzi, a.byte);
    if (!tutto) return no(400, 'Il PDF è arrivato incompleto: riprova.');
    const sha256 = crypto.createHash('sha256').update(tutto).digest('hex');
    const incId = String(inc.id);
    const imp = docImpostazioni(db);
    const esito = await db.runTransaction(async tx => {
        const [sa, si] = await Promise.all([tx.get(rif), tx.get(imp)]);
        const v = sa.exists ? (sa.data() || {}) : null;
        if (!v || v.stato !== 'caricamento') return null;
        const prima = breve(((si.exists ? (si.data() || {}) : {}).autorizzazioni || {})[incId]);
        const dopo = breve(Object.assign({}, v, { id: rif.id, sha256: sha256 }));
        tx.set(rif, { stato: 'pronta', sha256: sha256 }, { merge: true });
        if (prima && prima.id !== rif.id) tx.set(db.collection(RACCOLTA).doc(prima.id), { stato: 'sostituita', sostituita: timbro(prof) }, { merge: true });
        tx.set(imp, { autorizzazioni: { [incId]: dopo }, aggiornato: Date.now(), da: prof.firma || prof.email }, { merge: true });
        return { prima: prima, dopo: dopo };
    });
    if (!esito) return no(409, 'Questa autorizzazione è già stata caricata.');
    return { ok: true, completo: true, prima: esito.prima, dopo: esito.dopo };
}

/* "Poteri del firmatario verificati": si spunta (o si toglie la spunta)
   sull'autorizzazione in uso. Torna { ok, prima, dopo } (le due versioni). */
async function verifica(db, prof, inc, si) {
    const incId = String(inc.id);
    const imp = docImpostazioni(db);
    return db.runTransaction(async tx => {
        const s = await tx.get(imp);
        const prima = breve(((s.exists ? (s.data() || {}) : {}).autorizzazioni || {})[incId]);
        if (!prima) return no(404, 'Per questo incarico non c\'è un\'autorizzazione caricata.');
        const poteri = si === true ? (prima.poteri || timbro(prof)) : null;
        const dopo = Object.assign({}, prima, { poteri: poteri });
        tx.set(imp, { autorizzazioni: { [incId]: dopo }, aggiornato: Date.now(), da: prof.firma || prof.email }, { merge: true });
        tx.set(db.collection(RACCOLTA).doc(prima.id), { poteri: poteri }, { merge: true });
        return { ok: true, prima: prima, dopo: dopo };
    });
}
/* Toglie l'autorizzazione in uso: le lettere nuove non si preparano finche'
   non se ne carica un'altra; quelle gia' preparate tengono la loro. */
async function togli(db, prof, inc) {
    const incId = String(inc.id);
    const imp = docImpostazioni(db);
    return db.runTransaction(async tx => {
        const s = await tx.get(imp);
        const prima = breve(((s.exists ? (s.data() || {}) : {}).autorizzazioni || {})[incId]);
        if (!prima) return no(404, 'Per questo incarico non c\'è un\'autorizzazione caricata.');
        tx.set(imp, { autorizzazioni: { [incId]: null }, aggiornato: Date.now(), da: prof.firma || prof.email }, { merge: true });
        tx.set(db.collection(RACCOLTA).doc(prima.id), { stato: 'tolta', tolta: timbro(prof) }, { merge: true });
        return { ok: true, prima: prima };
    });
}

/* Un pezzo del PDF, per aprirlo dall'area riservata. Solo un'autorizzazione
   di quell'incarico: e' l'unico controllo che impedisce di aprire, con un
   numero a caso, quella di un altro. */
async function leggiPezzo(db, inc, id, n) {
    const rif = db.collection(RACCOLTA).doc(String(id || ''));
    const s = await rif.get();
    const a = s.exists ? (s.data() || {}) : null;
    if (!a || a.incaricoId !== String(inc.id) || a.stato === 'caricamento') return no(404, 'Autorizzazione non trovata.');
    n = Math.round(Number(n) || 0);
    if (!(n >= 0 && n < a.pezzi)) return no(400, 'Pezzo del PDF non valido.');
    const p = await rif.collection(PEZZI).doc(nomePezzo(n)).get();
    if (!p.exists) return no(404, 'Il PDF dell\'autorizzazione non è sul portale.');
    return { ok: true, n: n, pezzi: a.pezzi, nome: a.nome, byte: a.byte, dati: buffer((p.data() || {}).dati).toString('base64') };
}
/* Il PDF intero, per allegarlo alla PEC: null se non c'e' piu' o non e'
   quello fissato sulla lettera (stessa impronta). */
async function file(db, aut) {
    if (!aut || !aut.id) return null;
    const rif = db.collection(RACCOLTA).doc(String(aut.id));
    const tutto = await intero(rif, Number(aut.pezzi) || 0, Number(aut.byte) || 0);
    if (!tutto) return null;
    if (aut.sha256 && crypto.createHash('sha256').update(tutto).digest('hex') !== aut.sha256) return null;
    return tutto;
}
/* L'amministratore toglie dal portale i dati di un incarico a lavoro
   concluso: vanno via anche le sue autorizzazioni (schede e PDF), e quella in
   uso non c'e' piu'. L'attivazione resta. Torna quante ne ha tolte. */
async function dimenticaIncarico(db, incaricoId) {
    incaricoId = String(incaricoId || '');
    const q = await db.collection(RACCOLTA).where('incaricoId', '==', incaricoId).get();
    let tolte = 0;
    for (const s of q.docs) {
        const a = s.data() || {};
        for (let n = 0; n < (Number(a.pezzi) || 0); n++) {
            try { await db.collection(RACCOLTA).doc(s.id).collection(PEZZI).doc(nomePezzo(n)).delete(); } catch (_) { /* resta un pezzo: non fa danni */ }
        }
        await db.collection(RACCOLTA).doc(s.id).delete();
        tolte++;
    }
    try { await docImpostazioni(db).set({ autorizzazioni: { [incaricoId]: null } }, { merge: true }); } catch (_) { /* si vedra' come gia' tolta */ }
    return tolte;
}
/* Al momento dell'invio: i poteri del firmatario sono ancora verificati?
   (Se qualcuno ha tolto la verifica, la PEC aspetta.) */
async function verificata(db, aut) {
    if (!aut || !aut.id) return false;
    try {
        const s = await db.collection(RACCOLTA).doc(String(aut.id)).get();
        return !!(s.exists && (s.data() || {}).poteri);
    } catch (_) { return false; }
}
/* Il nome con cui va allegata: si capisca che e' l'autorizzazione anche se il
   file si chiama come la lettera. */
function nomeAllegato(aut) {
    const n = String((aut && aut.nome) || 'autorizzazione.pdf');
    return /autorizz/i.test(n) ? n : 'Autorizzazione - ' + n;
}

/* Che cosa fissare su una lettera nuova di questo incarico: { ok, dati },
   oppure il rifiuto se l'autorizzazione manca o non e' verificata. */
function perLettera(inc) {
    // in questo incarico si e' deciso di non allegarla: la lettera parte come prima, firmata dalla societa'
    if (inc && inc.autorizzazioneAllegata === false) return { ok: true, dati: null };
    const a = inc && inc.autorizzazione;
    if (!a) return no(409, 'Le PEC partono solo con l\'autorizzazione della società verificata: caricala nel riquadro «Autorizzazione della società» della pagina dell\'incarico, poi spunta «Ho verificato i poteri».');
    if (!a.poteri) return no(409, 'Per questo incarico è caricata l\'autorizzazione della società, che parte con ogni PEC: prima di preparare le lettere va spuntato «Ho verificato i poteri» nel riquadro «Autorizzazione della società».');
    return { ok: true, dati: { id: a.id, nome: a.nome, byte: a.byte, pezzi: a.pezzi, sha256: a.sha256, data: a.data, firmatario: a.firmatario, ruolo: a.ruolo, pec: a.pec || '' } };
}

module.exports = {
    RACCOLTA, RUOLI, breve, firmaDetta, detta, daImpostazioni,
    allega, nuova, pezzo, verifica, togli, leggiPezzo, file, verificata, nomeAllegato, perLettera, dimenticaIncarico
};
