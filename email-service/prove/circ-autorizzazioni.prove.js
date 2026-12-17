/* ============================================================
   PROVE - l'autorizzazione della società alla circolarizzazione
   ------------------------------------------------------------
       node prove/circ-autorizzazioni.prove.js

   Niente da installare e niente rete: Firestore, il server di
   posta e la casella PEC sono finti (prove/circ-finti.js), il
   codice provato e' quello vero.

   COSA DIMOSTRANO
     - vale per tutti gli incarichi, senza niente da attivare, ed e'
       obbligatoria: senza autorizzazione caricata, o finche' i poteri
       del firmatario non sono verificati, le lettere non si preparano
       ("nessun invio senza autorizzazione firmata e poteri
       verificati"); quelle a cura di altri si registrano lo stesso;
     - se la verifica viene tolta, la PEC in programma aspetta in coda
       e parte da sola quando e' verificata di nuovo;
     - una lettera preparata prima della regola, senza autorizzazione,
       finisce il suo giro com'era nata;
     - la carica e la verifica chi lavora sull'incarico, non chi ha la
       sola visualizzazione ne' chi non c'entra; un file che non e' un
       PDF, una data nel futuro, il firmatario o il ruolo mancanti sono
       respinti; tutto va nel registro, con l'impronta del file;
     - la lettera fissa l'autorizzazione: la PEC parte con due
       allegati (la lettera e l'autorizzazione, intera e uguale), al
       primo invio e ai solleciti, e il testo dice chi l'ha firmata e
       quando; l'anteprima lo mostra;
     - caricarne una nuova la sostituisce per le lettere nuove (e va
       verificata di nuovo); le lettere gia' preparate tengono la loro;
     - si apre dall'area riservata solo per gli incarichi che si
       vedono, anche in sola visualizzazione;
     - tolta: le lettere gia' preparate restano come sono, le nuove
       partono senza;
     - a lavoro concluso va via con i dati dell'incarico.
   ============================================================ */
'use strict';

const F = require('./circ-finti');
F.orologioFinto('2027-01-11T10:00:00+01:00');
const { dati, posta, avanti } = F;
const MIN = 60000, ORA = 60 * MIN, GIORNO = 24 * ORA;

const C = require('../lib/circ-comune');
const DATI = require('../lib/circ-dati');
const api = require('../api/circolarizzazioni');

const persone = [
    { id: 'p1', nome: 'Rossi', nomeProprio: 'Marta', email: 'marta@studio.it', attivo: true },
    { id: 'p2', nome: 'Bianchi', nomeProprio: 'Luca', email: 'luca@studio.it', attivo: true },
    { id: 'p3', nome: 'Verdi', nomeProprio: 'Anna', email: 'anna@studio.it', attivo: true },
    { id: 'p4', nome: 'Neri', nomeProprio: 'Giulia', email: 'giulia@studio.it', attivo: true, equityPartner: true },
    { id: 'p5', nome: 'Viola', nomeProprio: 'Sara', email: 'sara@studio.it', attivo: true },
    { id: 'p6', nome: 'Grigi', nomeProprio: 'Piero', email: 'piero@studio.it', attivo: true, foundingPartner: true }
];
const incarichi = [
    { id: 'inc-alfa', cliente: 'ALFA SANITA SRL', stato: 'attivo', respIncarico: 'Verdi', team: 'Rossi' },
    { id: 'inc-beta', cliente: 'BETA TESSILE SPA', stato: 'attivo', respIncarico: 'Verdi', qualita: 'Viola', team: 'Bianchi' }
];
dati.set('archivio/incarichi', { json: JSON.stringify(incarichi) });
dati.set('archivio/persone', { json: JSON.stringify(persone) });
['marta', 'luca', 'anna', 'giulia', 'sara', 'piero'].forEach(n => dati.set('utenti/' + n + '@studio.it', { nome: n, ruolo: 'procuratore', attivo: true }));
dati.set('utenti/admin@studio.it', { nome: 'Amministratore', ruolo: 'admin', attivo: true });

let passate = 0, fallite = 0;
function verifica(cosa, condizione, dettaglio) {
    if (condizione) { passate++; return; }
    fallite++;
    console.error('  NO  ' + cosa + (dettaglio !== undefined ? '\n        ' + JSON.stringify(dettaglio).slice(0, 700) : ''));
}
async function chiama(chi, corpo, metodo, intestazioni) {
    let st = 200, r = null;
    const res = { setHeader() { }, status(s) { st = s; return res; }, json(j) { r = j; return res; }, end() { return res; } };
    await api({ method: metodo || 'POST', headers: intestazioni || {}, body: Object.assign({ idToken: chi }, corpo) }, res);
    return Object.assign({ http: st }, r);
}
const giroProgrammato = () => chiama(null, {}, 'GET', { authorization: 'Bearer cron' });
const PDF = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(2000, 65)]);
// l'autorizzazione: piu' grande di un pezzo, per provare il caricamento a pezzi
const AUT1 = Buffer.concat([Buffer.from('%PDF-1.4\nautorizzazione uno\n'), Buffer.alloc(C.LIMITI.pezzoByte + 5000, 66)]);
const AUT2 = Buffer.concat([Buffer.from('%PDF-1.4\nautorizzazione due\n'), Buffer.alloc(3000, 67)]);
async function nuova(chi, incaricoId, campi) {
    const oggi = C.giornoRoma();
    const r = await chiama(chi, Object.assign({
        azione: 'crea', incaricoId: incaricoId, destinatario: 'Banca Uno S.p.A.', pec: 'banca.uno@pec.it', categoria: 'banca',
        bilancio: '2026-12-31', scadenza: C.aggiungiGiorni(oggi, 7),
        sollecito1: { data: C.aggiungiGiorni(oggi, 8), scadenza: C.aggiungiGiorni(oggi, 15) },
        allegatoNome: 'Lettera.pdf', allegatoDimensione: PDF.length
    }, campi));
    if (!r.ok || r.esterna) return r;
    const u = await chiama(chi, { azione: 'allegato', id: r.id, n: 0, dati: PDF.toString('base64') });
    return Object.assign({}, r, u);
}
/* Carica un'autorizzazione come fa l'area riservata: la scheda, poi i pezzi. */
async function carica(chi, incaricoId, buf, campi) {
    const r = await chiama(chi, Object.assign({ azione: 'autorizzazione-nuova', incaricoId: incaricoId, nome: 'Autorizzazione ALFA.pdf', dimensione: buf.length, data: '2027-01-08', firmatario: 'Mario Bianchi', ruolo: 'legale', pec: 'Alfa.Sanita@PEC-prova.it' }, campi));
    if (!r.ok) return r;
    let u = null;
    for (let n = 0; n < r.pezzi; n++) {
        u = await chiama(chi, { azione: 'autorizzazione-pezzo', incaricoId: incaricoId, id: r.id, n: n, dati: buf.slice(n * r.pezzoByte, (n + 1) * r.pezzoByte).toString('base64') });
        if (!u.ok) return u;
    }
    return Object.assign({ id: r.id, pezzi: r.pezzi }, u);
}
async function apri(chi, incaricoId, id) {
    const parti = [];
    let r = await chiama(chi, { azione: 'autorizzazione-leggi', incaricoId: incaricoId, id: id, n: 0 });
    if (!r.ok) return r;
    parti.push(Buffer.from(r.dati, 'base64'));
    for (let n = 1; n < r.pezzi; n++) {
        r = await chiama(chi, { azione: 'autorizzazione-leggi', incaricoId: incaricoId, id: id, n: n });
        if (!r.ok) return r;
        parti.push(Buffer.from(r.dati, 'base64'));
    }
    return { ok: true, buf: Buffer.concat(parti), nome: r.nome };
}
const scheda = id => DATI.leggi(F.db, id);
const registro = azione => [...dati.keys()].filter(k => /^circRegistro\//.test(k)).map(k => dati.get(k)).filter(v => v.azione === azione);
const alfa = async chi => (await chiama(chi || 'marta@studio.it', { azione: 'stato' })).incarichi.find(i => i.id === 'inc-alfa');

(async () => {
    /* ============ 0. senza autorizzazione verificata non parte niente ============ */
    let a = await alfa();
    verifica('l\'incarico non ha un\'autorizzazione, e non c\'è niente da attivare', a.autorizzazione === null && a.autorizzazioneAttiva === undefined, a);
    let r = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Banca Zero S.p.A.', pec: 'banca.zero@pec.it' });
    verifica('senza autorizzazione la lettera è respinta, e si dice che cosa fare', r.http === 409 && /solo con l'autorizzazione della società verificata/.test(r.msg) && /Ho verificato i poteri/.test(r.msg), r);
    r = await chiama('admin@studio.it', { azione: 'autorizzazione-attiva', incaricoId: 'inc-alfa', attiva: true });
    verifica('l\'attivazione non esiste', r.http === 400 || r.http === 404, r);
    const est = await chiama('marta@studio.it', { azione: 'crea', incaricoId: 'inc-alfa', destinatario: 'Banca Due', categoria: 'banca', bilancio: '2026-12-31', esterna: { tipo: 'gruppo', nome: 'EY S.p.A.' } });
    verifica('la lettera mandata da altri si registra, senza autorizzazione', est.ok && est.esterna && !(await scheda(est.id)).autorizzazione, est);

    /* ============ 2. chi la carica, e che cosa ============ */
    r = await carica('luca@studio.it', 'inc-alfa', AUT1);
    verifica('chi non lavora sull\'incarico non la carica', r.http === 403, r);
    r = await carica('giulia@studio.it', 'inc-alfa', AUT1);
    verifica('il partner in sola visualizzazione nemmeno', r.http === 403 && /sola visualizzazione/.test(r.msg), r);
    r = await carica('marta@studio.it', 'inc-alfa', AUT1, { data: '2027-02-01' });
    verifica('una data nel futuro è respinta', r.http === 400 && /futuro/.test(r.msg), r);
    r = await carica('marta@studio.it', 'inc-alfa', AUT1, { firmatario: '' });
    verifica('senza il firmatario è respinta', r.http === 400 && /firmato/.test(r.msg), r);
    r = await carica('marta@studio.it', 'inc-alfa', AUT1, { pec: 'non-una-pec' });
    verifica('senza la PEC della società (va in copia) è respinta', r.http === 400 && /PEC della società/.test(r.msg), r);
    r = await carica('marta@studio.it', 'inc-alfa', AUT1, { ruolo: 'amico' });
    verifica('un ruolo inventato è respinto', r.http === 400 && /procuratore/.test(r.msg), r);
    r = await carica('marta@studio.it', 'inc-alfa', Buffer.from('non sono un pdf, sono un testo qualsiasi'));
    verifica('un file che non è un PDF è respinto', r.http === 400 && /non è un PDF/.test(r.msg), r);
    r = await carica('marta@studio.it', 'inc-alfa', Buffer.alloc(C.LIMITI.pdfMaxByte + 1, 65));
    verifica('un PDF troppo grande è respinto', r.http === 413, r);
    verifica('niente nel registro finora', registro('autorizzazione-caricata').length === 0);
    const u1 = await carica('marta@studio.it', 'inc-alfa', AUT1);
    verifica('il team la carica, a pezzi', u1.ok && u1.completo && u1.pezzi === 2 && u1.autorizzazione.firmatario === 'Mario Bianchi' && u1.autorizzazione.ruolo === 'legale' && u1.autorizzazione.pec === 'alfa.sanita@pec-prova.it' && !u1.autorizzazione.poteri, u1);
    const regC = registro('autorizzazione-caricata');
    verifica('nel registro, con l\'impronta del file', regC.length === 1 && regC[0].dati.sha256 === require('crypto').createHash('sha256').update(AUT1).digest('hex') && /Mario Bianchi, legale rappresentante/.test(regC[0].campi[0].dopo) && regC[0].campi[0].prima === 'nessuna', regC);
    a = await alfa('giulia@studio.it');
    verifica('chi ha la sola visualizzazione la vede', a.autorizzazione && a.autorizzazione.nome === 'Autorizzazione ALFA.pdf' && a.autorizzazione.data === '2027-01-08', a);
    let ap = await apri('giulia@studio.it', 'inc-alfa', u1.autorizzazione.id);
    verifica('e la apre: il PDF è intero', ap.ok && ap.buf.equals(AUT1), ap.ok ? ap.buf.length : ap);
    ap = await apri('luca@studio.it', 'inc-alfa', u1.autorizzazione.id);
    verifica('chi non segue l\'incarico non la apre', !ap.ok && ap.http === 403, ap);
    ap = await apri('luca@studio.it', 'inc-beta', u1.autorizzazione.id);
    verifica('nemmeno passando da un suo incarico', !ap.ok && ap.http === 404, ap);

    /* ============ 3. i poteri del firmatario ============ */
    r = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Banca Uno S.p.A.', pec: 'banca.uno@pec.it' });
    verifica('con i poteri da verificare la lettera è respinta', r.http === 409 && /Ho verificato i poteri/.test(r.msg), r);
    const lb = await nuova('luca@studio.it', 'inc-beta');
    verifica('nemmeno nell\'altro incarico, che non ce l\'ha', lb.http === 409, lb);
    r = await chiama('giulia@studio.it', { azione: 'autorizzazione-verifica', incaricoId: 'inc-alfa', verificati: true });
    verifica('il partner in sola visualizzazione non li verifica', r.http === 403, r);
    r = await chiama('anna@studio.it', { azione: 'autorizzazione-verifica', incaricoId: 'inc-alfa', verificati: true });
    verifica('la responsabile dell\'incarico li verifica', r.ok && r.autorizzazione.poteri && r.autorizzazione.poteri.da === 'anna@studio.it', r);
    const regV = registro('autorizzazione-verificata');
    verifica('nel registro', regV.length === 1 && regV[0].campi[0].dopo === 'verificati' && regV[0].da === 'anna@studio.it', regV);
    r = await chiama('marta@studio.it', { azione: 'autorizzazione-verifica', incaricoId: 'inc-alfa', verificati: true });
    verifica('verificarli di nuovo non cambia chi l\'ha fatto e non scrive niente', r.ok && r.autorizzazione.poteri.da === 'anna@studio.it' && registro('autorizzazione-verificata').length === 1);

    /* ============ 4. la lettera la fissa, la PEC parte con due allegati ============ */
    const an = await chiama('marta@studio.it', { azione: 'anteprima', incaricoId: 'inc-alfa', passo: 'primo', destinatario: 'Banca Uno S.p.A.', categoria: 'banca', bilancio: '2026-12-31' });
    verifica('l\'anteprima dice quale autorizzazione si allega e chi l\'ha firmata, con la società in copia', an.ok && an.autorizzazione === 'Autorizzazione ALFA.pdf' && an.copia.join() === 'alfa.sanita@pec-prova.it' && /autorizzazione dell?'8 gennaio 2027, sottoscritta da Mario Bianchi in qualità di legale rappresentante/.test(an.testo), [an.autorizzazione, an.testo && an.testo.slice(0, 900)]);
    const anB = await chiama('luca@studio.it', { azione: 'anteprima', incaricoId: 'inc-beta', passo: 'primo', destinatario: 'Banca Uno S.p.A.', categoria: 'banca', bilancio: '2026-12-31' });
    verifica('nell\'altro incarico niente', anB.ok && !anB.autorizzazione && anB.testo.indexOf('autorizzazione') < 0);
    const l1 = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Banca Uno S.p.A.', pec: 'banca.uno@pec.it' });
    const l2 = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Studio Legale Uno', pec: 'legale.uno@pec.it', categoria: 'legale' });
    verifica('verificati i poteri, le lettere si preparano', l1.ok && l1.completo && l2.ok && l2.completo, [l1, l2]);
    let s1 = await scheda(l1.id);
    verifica('la lettera fissa l\'autorizzazione', s1.autorizzazione && s1.autorizzazione.id === u1.autorizzazione.id && s1.autorizzazione.sha256 === u1.autorizzazione.sha256 && s1.autorizzazione.firmatario === 'Mario Bianchi', s1.autorizzazione);
    const regQ = registro('lettera-in-coda').filter(v => v.codice === s1.codice);
    verifica('il registro della lettera dice con quale autorizzazione parte', regQ.length === 1 && /Con l'autorizzazione della società «Autorizzazione ALFA.pdf» del 08\/01\/2027/.test(regQ[0].dettaglio) && regQ[0].dati.autorizzazioneSha256 === u1.autorizzazione.sha256, regQ[0] && regQ[0].dettaglio);
    // una lettera preparata PRIMA della regola, senza autorizzazione (la si toglie a mano dalla scheda)
    F.autorizzaIncarichi(['inc-beta']);
    const lv = await nuova('luca@studio.it', 'inc-beta');
    const dv = dati.get('circInvii/' + lv.id); delete dv.autorizzazione; dati.set('circInvii/' + lv.id, dv);
    const el = await chiama('giulia@studio.it', { azione: 'elenco', incaricoId: 'inc-alfa' });
    const v1 = el.schede.find(x => x.id === l1.id);
    verifica('l\'elenco mostra l\'autorizzazione della lettera', v1 && v1.autorizzazione && v1.autorizzazione.nome === 'Autorizzazione ALFA.pdf' && v1.autorizzazione.id === u1.autorizzazione.id, v1 && v1.autorizzazione);

    const p0 = posta.length;
    await giroProgrammato();
    const partite = posta.slice(p0);
    const pec1 = partite.find(m => m.to === 'banca.uno@pec.it' && /ALFA/.test(m.subject)), pecB = partite.find(m => m.to === 'banca.uno@pec.it' && /BETA/.test(m.subject));
    verifica('partono', pec1 && pecB && !partite.some(m => m.to === 'banca.zero@pec.it'), partite.map(m => m.to + ' ' + m.subject));
    verifica('la PEC parte con la lettera e l\'autorizzazione, intera', pec1.attachments.length === 2 && pec1.attachments[0].filename === 'Lettera.pdf' && pec1.attachments[1].filename === 'Autorizzazione ALFA.pdf' && pec1.attachments[1].content.equals(AUT1), pec1.attachments.map(x => x.filename));
    verifica('la società è in copia della PEC', pec1.cc === 'alfa.sanita@pec-prova.it', pec1.cc);
    verifica('il testo dice chi l\'ha firmata e quando, anche in HTML', /Alleghiamo inoltre l'autorizzazione dell?'8 gennaio 2027/.test(pec1.text) && pec1.html.indexOf('Mario Bianchi') >= 0, pec1.text.slice(0, 900));
    verifica('la lettera preparata prima della regola finisce il suo giro com\'era nata: un allegato solo', pecB.attachments.length === 1 && pecB.text.indexOf('autorizzazione') < 0, pecB.attachments.map(x => x.filename));

    // la società risponde dalla sua PEC (è in copia): resta sulla lettera, ma non è la risposta
    F.risposta({ da: 'alfa.sanita@pec-prova.it', oggetto: 'R: ' + pec1.subject, inRisposta: String(pec1.messageId).replace(/[<>]/g, ''), testo: 'Ricevuto.' });
    await chiama('marta@studio.it', { azione: 'controlla' });
    s1 = await scheda(l1.id);
    verifica('un messaggio della società in copia non è la risposta: i solleciti restano', s1.risposte.length === 1 && s1.risposte[0].copia === true && !s1.risposta && s1.passi.sollecito1.stato === 'programmato', [s1.risposte, s1.passi.sollecito1.stato]);

    /* ============ 5. una nuova la sostituisce, per le lettere nuove ============ */
    const u2 = await carica('marta@studio.it', 'inc-alfa', AUT2, { nome: 'firma procuratore.pdf', data: '2027-01-10', firmatario: 'Carla Neri', ruolo: 'procuratore' });
    verifica('caricata la nuova, va verificata di nuovo', u2.ok && u2.completo && !u2.autorizzazione.poteri && u2.autorizzazione.id !== u1.autorizzazione.id, u2);
    const regC2 = registro('autorizzazione-caricata');
    verifica('il registro dice che sostituisce quella di prima', regC2.length === 2 && /Mario Bianchi/.test(regC2[1].campi[0].prima) && /Carla Neri, procuratore/.test(regC2[1].campi[0].dopo) && /Sostituisce/.test(regC2[1].dettaglio), regC2[1]);
    verifica('quella di prima resta salvata, come sostituita', dati.get('circAutorizzazioni/' + u1.autorizzazione.id).stato === 'sostituita');
    r = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Banca Tre S.p.A.', pec: 'banca.tre@pec.it' });
    verifica('finché non è verificata, niente lettere nuove', r.http === 409, r);
    await chiama('marta@studio.it', { azione: 'autorizzazione-verifica', incaricoId: 'inc-alfa', verificati: true });
    const l3 = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Banca Tre S.p.A.', pec: 'banca.tre@pec.it' });
    verifica('verificata, la lettera nuova fissa la nuova', l3.ok && (await scheda(l3.id)).autorizzazione.id === u2.autorizzazione.id);
    ap = await apri('marta@studio.it', 'inc-alfa', u1.autorizzazione.id);
    verifica('quella sostituita si apre ancora (è allegata a lettere già preparate)', ap.ok && ap.buf.equals(AUT1));

    /* ============ 5b. tolta la verifica, la PEC in programma aspetta ============ */
    r = await chiama('marta@studio.it', { azione: 'autorizzazione-verifica', incaricoId: 'inc-alfa', verificati: false });
    verifica('il team toglie la verifica, e va nel registro', r.ok && !r.autorizzazione.poteri && registro('autorizzazione-verificata').some(v => v.campi[0].dopo === 'da verificare'), r);
    const pAtt = posta.length;
    await giroProgrammato();
    let s3 = await scheda(l3.id);
    verifica('la PEC in coda non parte: aspetta, e la scheda dice perché', !posta.slice(pAtt).some(m => m.to === 'banca.tre@pec.it') && s3.passi.primo.stato === 'coda' && /In attesa/.test(s3.passi.primo.errore || ''), s3.passi.primo);
    await giroProgrammato();
    verifica('nemmeno al giro dopo', !posta.slice(pAtt).some(m => m.to === 'banca.tre@pec.it') && (await scheda(l3.id)).passi.primo.stato === 'coda');
    await chiama('anna@studio.it', { azione: 'autorizzazione-verifica', incaricoId: 'inc-alfa', verificati: true });
    avanti(31 * MIN);
    await giroProgrammato();
    s3 = await scheda(l3.id);
    verifica('verificata di nuovo, parte da sola', posta.slice(pAtt).some(m => m.to === 'banca.tre@pec.it') && s3.passi.primo.stato === 'inviato', s3.passi.primo);

    /* ============ 6. il sollecito allega quella con cui la lettera è nata ============ */
    avanti(8 * GIORNO + ORA);
    const p1 = posta.length;
    await giroProgrammato();
    const sol = posta.slice(p1).find(m => m.to === 'banca.uno@pec.it' && /ALFA/.test(m.subject));
    verifica('il sollecito parte con la stessa autorizzazione della prima PEC', sol && sol.attachments.length === 2 && sol.attachments[1].content.equals(AUT1) && /con l'autorizzazione della Società/.test(sol.text), sol && sol.attachments.map(x => x.filename));
    const pec3 = posta.slice(p0).find(m => m.to === 'banca.tre@pec.it');
    verifica('la lettera nuova è partita con la nuova, col nome che si capisce', pec3 && pec3.attachments[1].filename === 'Autorizzazione - firma procuratore.pdf' && pec3.attachments[1].content.equals(AUT2) && /sottoscritta da Carla Neri in qualità di procuratore/.test(pec3.text), pec3 && pec3.attachments.map(x => x.filename));

    /* ============ 7. tolta: le lettere preparate tengono la loro ============ */
    r = await chiama('giulia@studio.it', { azione: 'autorizzazione-togli', incaricoId: 'inc-alfa' });
    verifica('il partner in sola visualizzazione non la toglie', r.http === 403, r);
    r = await chiama('marta@studio.it', { azione: 'autorizzazione-togli', incaricoId: 'inc-alfa' });
    verifica('il team la toglie, e va nel registro', r.ok && registro('autorizzazione-tolta').length === 1 && /Carla Neri/.test(registro('autorizzazione-tolta')[0].campi[0].prima));
    a = await alfa();
    verifica('l\'incarico resta senza autorizzazione', a.autorizzazione === null, a);
    verifica('la lettera già preparata tiene la sua', (await scheda(l3.id)).autorizzazione.id === u2.autorizzazione.id && dati.get('circAutorizzazioni/' + u2.autorizzazione.id).stato === 'tolta');
    const l4 = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Banca Quattro S.p.A.', pec: 'banca.quattro@pec.it' });
    verifica('e le lettere nuove non si preparano finché non se ne carica un\'altra', l4.http === 409, l4);

    /* ============ 9. a lavoro concluso: via dal portale con l'incarico ============ */
    r = await chiama('admin@studio.it', { azione: 'cancella-incarico', incaricoId: 'inc-alfa', conferma: 'CANCELLA' });
    const resto = [...dati.keys()].filter(k => /^circAutorizzazioni\//.test(k) && /inc-alfa/.test(JSON.stringify(dati.get(k)) || ''));
    const pezziAlfa = [...dati.keys()].filter(k => k.indexOf('circAutorizzazioni/' + u1.autorizzazione.id + '/') === 0 || k.indexOf('circAutorizzazioni/' + u2.autorizzazione.id + '/') === 0);
    verifica('cancellando i dati dell\'incarico vanno via anche le autorizzazioni, con i PDF', r.ok && r.autorizzazioni === 2 && resto.length === 0 && pezziAlfa.length === 0, [r, resto, pezziAlfa]);
    verifica('quella dell\'altro incarico resta', !!dati.get('circAutorizzazioni/aut-inc-beta'));
    const regX = registro('incarico-cancellato');
    verifica('e il registro lo dice', regX.length === 1 && /2 autorizzazioni della società tolte/.test(regX[0].dettaglio), regX[0] && regX[0].dettaglio);

    /* ============ 10. per conto del collegio sindacale (o del sindaco, o di un'altra società di revisione) ============ */
    const conto = C.messaggio({ cliente: 'ALFA SANITA SRL', destinatario: 'Banca Uno S.p.A.', pec: 'banca.uno@pec.it', categoria: 'banca', bilancio: '2026-12-31', codice: 'RVL-PROVA1',
        scadenza: '2027-01-20', passi: { primo: {} }, committente: { tipo: 'collegio', nome: 'Collegio sindacale di ALFA SANITA SRL' },
        autorizzazione: { data: '2027-01-08', firmatario: 'Mario Bianchi', ruolo: 'legale', pec: 'alfa.sanita@pec-prova.it' } }, 'primo');
    verifica('per conto del collegio la PEC dice di rispondere direttamente al soggetto incaricato, con il suo nome', /Vi autorizza a fornire le informazioni richieste direttamente al soggetto incaricato della revisione legale \(Collegio sindacale di ALFA SANITA SRL\)\./.test(conto.testo) && conto.testo.indexOf('Revilaw') < 0, conto.testo.slice(0, 900));

    /* ============ 11. "Allega l'autorizzazione alla PEC": di base sì, la tolgono qualità ed equity ============ */
    const beta = async chi => (await chiama(chi || 'luca@studio.it', { azione: 'stato' })).incarichi.find(i => i.id === 'inc-beta');
    const allega = (chi, si) => chiama(chi, { azione: 'autorizzazione-allega', incaricoId: 'inc-beta', allega: si });
    let b = await beta();
    verifica('di base l\'autorizzazione si allega', b.autorizzazioneAllegata === true && !b.autorizzazioneEsclusa, b);
    r = await allega('luca@studio.it', false);
    verifica('chi è nel team non la toglie', r.http === 403 && /responsabili della qualità e gli equity partner/.test(r.msg), r);
    r = await allega('anna@studio.it', false);
    verifica('nemmeno il responsabile dell\'incarico', r.http === 403, r);
    r = await allega('piero@studio.it', false);
    verifica('nemmeno il founding partner', r.http === 403, r);
    r = await allega('giulia@studio.it', false);
    verifica('l\'equity partner la toglie', r.ok && r.autorizzazioneAllegata === false, r);
    const regAl = registro('autorizzazione-allegata');
    verifica('nel registro, con chi', regAl.length === 1 && regAl[0].da === 'giulia@studio.it' && regAl[0].campi[0].prima === 'sì' && regAl[0].campi[0].dopo === 'no', regAl);
    b = await beta();
    verifica('l\'incarico dice che non si allega, e chi l\'ha deciso', b.autorizzazioneAllegata === false && b.autorizzazioneEsclusa && b.autorizzazioneEsclusa.da === 'giulia@studio.it', b);
    const anNo = await chiama('luca@studio.it', { azione: 'anteprima', incaricoId: 'inc-beta', passo: 'primo', destinatario: 'Banca Sei S.p.A.', categoria: 'banca', bilancio: '2026-12-31' });
    verifica('l\'anteprima non la mostra più', anNo.ok && !anNo.autorizzazione && anNo.testo.indexOf('autorizzazione') < 0 && anNo.copia.length === 0, anNo.autorizzazione);
    const l6 = await nuova('luca@studio.it', 'inc-beta', { destinatario: 'Banca Sei S.p.A.', pec: 'banca.sei@pec.it' });
    verifica('la lettera si prepara senza autorizzazione', l6.ok && l6.completo && !(await scheda(l6.id)).autorizzazione, l6);
    const p6 = posta.length;
    await giroProgrammato();
    const pec6 = posta.slice(p6).find(m => m.to === 'banca.sei@pec.it');
    verifica('e la PEC parte con la sola lettera, senza la società in copia', pec6 && pec6.attachments.length === 1 && !pec6.cc && pec6.text.indexOf('autorizzazione') < 0, pec6 && pec6.attachments.map(x => x.filename));
    r = await allega('sara@studio.it', true);
    verifica('la responsabile della qualità dell\'incarico la rimette', r.ok && r.autorizzazioneAllegata === true && registro('autorizzazione-allegata').length === 2, r);
    const l7 = await nuova('luca@studio.it', 'inc-beta', { destinatario: 'Banca Sette S.p.A.', pec: 'banca.sette@pec.it' });
    verifica('rimessa, la lettera nuova porta di nuovo l\'autorizzazione', l7.ok && !!(await scheda(l7.id)).autorizzazione, l7);
    verifica('la lettera preparata senza resta senza', !(await scheda(l6.id)).autorizzazione);

    /* ============ 12. "per conto di": lo impostano gli stessi ============ */
    const com = (chi, x) => chiama(chi, { azione: 'committente', incaricoId: 'inc-beta', committente: x });
    const collegio = { tipo: 'collegio', nome: 'Collegio sindacale di BETA TESSILE SPA', casella: 'studio' };
    r = await com('luca@studio.it', collegio);
    verifica('chi è nel team non imposta «per conto di»', r.http === 403, r);
    r = await com('piero@studio.it', collegio);
    verifica('nemmeno il founding partner', r.http === 403, r);
    r = await com('giulia@studio.it', collegio);
    verifica('l\'equity partner lo imposta', r.ok && r.committente && r.committente.nome === collegio.nome, r);
    r = await com('sara@studio.it', null);
    verifica('la responsabile della qualità lo toglie', r.ok && r.committente === null, r);
    const stS = await chiama('sara@studio.it', { azione: 'stato' });
    verifica('chi decide riceve l\'elenco delle caselle (senza credenziali), chi è nel team no', Array.isArray(stS.caselle) && stS.caselle.every(x => !('password' in x)) && !(await chiama('luca@studio.it', { azione: 'stato' })).caselle);

    console.log('\nautorizzazione della società: ' + passate + ' verifiche passate' + (fallite ? ', ' + fallite + ' FALLITE' : ''));
    process.exit(fallite ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
