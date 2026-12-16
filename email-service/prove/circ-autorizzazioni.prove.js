/* ============================================================
   PROVE - l'autorizzazione della società alla circolarizzazione
   ------------------------------------------------------------
       node prove/circ-autorizzazioni.prove.js

   Niente da installare e niente rete: Firestore, il server di
   posta e la casella PEC sono finti (prove/circ-finti.js), il
   codice provato e' quello vero.

   COSA DIMOSTRANO
     - si usa solo negli incarichi in cui l'amministratore la attiva
       (gli altri restano con la gestione normale): la attiva e la
       disattiva solo lui, e resta nel registro;
     - in un incarico attivato le lettere nuove non si preparano
       senza autorizzazione caricata, ne' con i poteri del firmatario
       ancora da verificare ("nessun invio senza autorizzazione
       firmata e poteri verificati");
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
     - tolta o disattivata: le lettere gia' preparate restano come
       sono, nell'incarico disattivato le nuove partono senza.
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
    { id: 'p4', nome: 'Neri', nomeProprio: 'Giulia', email: 'giulia@studio.it', attivo: true, equityPartner: true }
];
const incarichi = [
    { id: 'inc-alfa', cliente: 'ALFA SANITA SRL', stato: 'attivo', respIncarico: 'Verdi', team: 'Rossi' },
    { id: 'inc-beta', cliente: 'BETA TESSILE SPA', stato: 'attivo', respIncarico: 'Verdi', team: 'Bianchi' }
];
dati.set('archivio/incarichi', { json: JSON.stringify(incarichi) });
dati.set('archivio/persone', { json: JSON.stringify(persone) });
['marta', 'luca', 'anna', 'giulia'].forEach(n => dati.set('utenti/' + n + '@studio.it', { nome: n, ruolo: 'procuratore', attivo: true }));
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
    const r = await chiama(chi, Object.assign({ azione: 'autorizzazione-nuova', incaricoId: incaricoId, nome: 'Autorizzazione ALFA.pdf', dimensione: buf.length, data: '2027-01-08', firmatario: 'Mario Bianchi', ruolo: 'legale' }, campi));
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
    /* ============ 0. l'attivazione, solo dell'amministratore ============ */
    const attiva = (chi, si, inc) => chiama(chi, { azione: 'autorizzazione-attiva', incaricoId: inc || 'inc-alfa', attiva: si });
    let r = await carica('marta@studio.it', 'inc-alfa', AUT1);
    verifica('finché non è attiva il team non la carica', r.http === 403 && /amministratore/.test(r.msg), r);
    let a = await alfa();
    verifica('e l\'incarico ha la gestione normale', !a.autorizzazioneAttiva && a.autorizzazione === undefined, a);
    const l0 = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Banca Zero S.p.A.', pec: 'banca.zero@pec.it' });
    verifica('le lettere si preparano come sempre', l0.ok && l0.completo && !(await scheda(l0.id)).autorizzazione, l0);
    r = await attiva('marta@studio.it', true);
    verifica('il team non la attiva', r.http === 403, r);
    r = await attiva('giulia@studio.it', true);
    verifica('il partner nemmeno', r.http === 403, r);
    r = await attiva('admin@studio.it', true);
    verifica('l\'amministratore la attiva', r.ok && r.autorizzazioneAttiva === true, r);
    const regA = registro('autorizzazione-attivata');
    verifica('nel registro dell\'incarico', regA.length === 1 && regA[0].incaricoId === 'inc-alfa' && regA[0].campi[0].prima === 'non attiva' && regA[0].campi[0].dopo === 'attiva', regA);
    r = await attiva('admin@studio.it', true);
    verifica('attivarla di nuovo non scrive niente', r.ok && registro('autorizzazione-attivata').length === 1);
    a = await alfa();
    verifica('attiva e ancora senza autorizzazione', a.autorizzazioneAttiva === true && a.autorizzazione === null, a);
    const beta = (await chiama('luca@studio.it', { azione: 'stato' })).incarichi.find(i => i.id === 'inc-beta');
    verifica('l\'altro incarico resta con la gestione normale', !beta.autorizzazioneAttiva, beta);

    /* ============ 1. senza autorizzazione le lettere non si preparano ============ */
    r = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Banca Uno S.p.A.', pec: 'banca.uno@pec.it' });
    verifica('senza autorizzazione la lettera è respinta', r.http === 409 && /caricala/.test(r.msg), r);
    const est = await chiama('marta@studio.it', { azione: 'crea', incaricoId: 'inc-alfa', destinatario: 'Banca Due', categoria: 'banca', bilancio: '2026-12-31', esterna: { tipo: 'gruppo', nome: 'EY S.p.A.' } });
    verifica('la lettera mandata da altri si registra lo stesso, senza autorizzazione', est.ok && est.esterna && !(await scheda(est.id)).autorizzazione, est);
    const lb = await nuova('luca@studio.it', 'inc-beta');
    verifica('nell\'altro incarico le lettere partono come sempre', lb.ok && lb.completo && !(await scheda(lb.id)).autorizzazione, lb);

    /* ============ 2. chi la carica, e che cosa ============ */
    r = await carica('luca@studio.it', 'inc-alfa', AUT1);
    verifica('chi non lavora sull\'incarico non la carica', r.http === 403, r);
    r = await carica('giulia@studio.it', 'inc-alfa', AUT1);
    verifica('il partner in sola visualizzazione nemmeno', r.http === 403 && /sola visualizzazione/.test(r.msg), r);
    r = await carica('marta@studio.it', 'inc-alfa', AUT1, { data: '2027-02-01' });
    verifica('una data nel futuro è respinta', r.http === 400 && /futuro/.test(r.msg), r);
    r = await carica('marta@studio.it', 'inc-alfa', AUT1, { firmatario: '' });
    verifica('senza il firmatario è respinta', r.http === 400 && /firmato/.test(r.msg), r);
    r = await carica('marta@studio.it', 'inc-alfa', AUT1, { ruolo: 'amico' });
    verifica('un ruolo inventato è respinto', r.http === 400 && /procuratore/.test(r.msg), r);
    r = await carica('marta@studio.it', 'inc-alfa', Buffer.from('non sono un pdf, sono un testo qualsiasi'));
    verifica('un file che non è un PDF è respinto', r.http === 400 && /non è un PDF/.test(r.msg), r);
    r = await carica('marta@studio.it', 'inc-alfa', Buffer.alloc(C.LIMITI.pdfMaxByte + 1, 65));
    verifica('un PDF troppo grande è respinto', r.http === 413, r);
    verifica('niente nel registro finora', registro('autorizzazione-caricata').length === 0);
    const u1 = await carica('marta@studio.it', 'inc-alfa', AUT1);
    verifica('il team la carica, a pezzi', u1.ok && u1.completo && u1.pezzi === 2 && u1.autorizzazione.firmatario === 'Mario Bianchi' && u1.autorizzazione.ruolo === 'legale' && !u1.autorizzazione.poteri, u1);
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
    verifica('con i poteri da verificare la lettera è respinta', r.http === 409 && /Poteri del firmatario verificati/.test(r.msg), r);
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
    verifica('l\'anteprima dice quale autorizzazione si allega e chi l\'ha firmata', an.ok && an.autorizzazione === 'Autorizzazione ALFA.pdf' && /autorizzazione dell?'8 gennaio 2027, sottoscritta da Mario Bianchi in qualità di legale rappresentante/.test(an.testo), [an.autorizzazione, an.testo && an.testo.slice(0, 900)]);
    const anB = await chiama('luca@studio.it', { azione: 'anteprima', incaricoId: 'inc-beta', passo: 'primo', destinatario: 'Banca Uno S.p.A.', categoria: 'banca', bilancio: '2026-12-31' });
    verifica('nell\'altro incarico niente', anB.ok && !anB.autorizzazione && anB.testo.indexOf('autorizzazione') < 0);
    const l1 = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Banca Uno S.p.A.', pec: 'banca.uno@pec.it' });
    const l2 = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Studio Legale Uno', pec: 'legale.uno@pec.it', categoria: 'legale' });
    verifica('verificati i poteri, le lettere si preparano', l1.ok && l1.completo && l2.ok && l2.completo, [l1, l2]);
    let s1 = await scheda(l1.id);
    verifica('la lettera fissa l\'autorizzazione', s1.autorizzazione && s1.autorizzazione.id === u1.autorizzazione.id && s1.autorizzazione.sha256 === u1.autorizzazione.sha256 && s1.autorizzazione.firmatario === 'Mario Bianchi', s1.autorizzazione);
    const regQ = registro('lettera-in-coda').filter(v => v.codice === s1.codice);
    verifica('il registro della lettera dice con quale autorizzazione parte', regQ.length === 1 && /Con l'autorizzazione della società «Autorizzazione ALFA.pdf» del 08\/01\/2027/.test(regQ[0].dettaglio) && regQ[0].dati.autorizzazioneSha256 === u1.autorizzazione.sha256, regQ[0] && regQ[0].dettaglio);
    const el = await chiama('giulia@studio.it', { azione: 'elenco', incaricoId: 'inc-alfa' });
    const v1 = el.schede.find(x => x.id === l1.id);
    verifica('l\'elenco mostra l\'autorizzazione della lettera', v1 && v1.autorizzazione && v1.autorizzazione.nome === 'Autorizzazione ALFA.pdf' && v1.autorizzazione.id === u1.autorizzazione.id, v1 && v1.autorizzazione);

    const p0 = posta.length;
    await giroProgrammato();
    const partite = posta.slice(p0);
    const pec1 = partite.find(m => m.to === 'banca.uno@pec.it' && /ALFA/.test(m.subject)), pecB = partite.find(m => m.to === 'banca.uno@pec.it' && /BETA/.test(m.subject));
    const pecZ = partite.find(m => m.to === 'banca.zero@pec.it');
    verifica('partono', pec1 && pecB && pecZ, partite.map(m => m.to + ' ' + m.subject));
    verifica('la PEC parte con la lettera e l\'autorizzazione, intera', pec1.attachments.length === 2 && pec1.attachments[0].filename === 'Lettera.pdf' && pec1.attachments[1].filename === 'Autorizzazione ALFA.pdf' && pec1.attachments[1].content.equals(AUT1), pec1.attachments.map(x => x.filename));
    verifica('il testo dice chi l\'ha firmata e quando, anche in HTML', /Alleghiamo inoltre l'autorizzazione dell?'8 gennaio 2027/.test(pec1.text) && pec1.html.indexOf('Mario Bianchi') >= 0, pec1.text.slice(0, 900));
    verifica('la lettera preparata prima dell\'attivazione e l\'altro incarico: un allegato solo', pecZ.attachments.length === 1 && pecB.attachments.length === 1 && pecZ.text.indexOf('autorizzazione') < 0);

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
    verifica('l\'incarico resta attivo, senza autorizzazione', a.autorizzazioneAttiva === true && a.autorizzazione === null, a);
    r = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Banca Quattro S.p.A.', pec: 'banca.quattro@pec.it' });
    verifica('e le lettere nuove non si preparano', r.http === 409, r);
    verifica('la lettera già preparata tiene la sua', (await scheda(l3.id)).autorizzazione.id === u2.autorizzazione.id && dati.get('circAutorizzazioni/' + u2.autorizzazione.id).stato === 'tolta');

    /* ============ 8. disattivata: si torna alla gestione normale ============ */
    r = await attiva('admin@studio.it', false);
    verifica('l\'amministratore la disattiva', r.ok && r.autorizzazioneAttiva === false && registro('autorizzazione-attivata').length === 2 && registro('autorizzazione-attivata')[1].campi[0].dopo === 'non attiva');
    a = await alfa();
    verifica('l\'incarico torna alla gestione normale', !a.autorizzazioneAttiva && a.autorizzazione === undefined, a);
    r = await carica('marta@studio.it', 'inc-alfa', AUT2);
    verifica('e il team non la carica più', r.http === 403, r);
    const l4 = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Banca Quattro S.p.A.', pec: 'banca.quattro@pec.it' });
    verifica('la lettera nuova si prepara e parte senza autorizzazione', l4.ok && l4.completo && !(await scheda(l4.id)).autorizzazione, l4);
    const p2 = posta.length;
    await giroProgrammato();
    const pec4 = posta.slice(p2).find(m => m.to === 'banca.quattro@pec.it');
    verifica('con un allegato solo e senza la frase', pec4 && pec4.attachments.length === 1 && pec4.text.indexOf('autorizzazione') < 0);

    /* ============ 9. a lavoro concluso: via dal portale con l'incarico ============ */
    r = await chiama('admin@studio.it', { azione: 'cancella-incarico', incaricoId: 'inc-alfa', conferma: 'CANCELLA' });
    const resto = [...dati.keys()].filter(k => /^circAutorizzazioni\//.test(k) && /inc-alfa/.test(JSON.stringify(dati.get(k)) || ''));
    verifica('cancellando i dati dell\'incarico vanno via anche le autorizzazioni, con i PDF', r.ok && r.autorizzazioni === 2 && resto.length === 0 && ![...dati.keys()].some(k => /^circAutorizzazioni\/.+\/pezzi\//.test(k)), [r, resto]);
    const regX = registro('incarico-cancellato');
    verifica('e il registro lo dice', regX.length === 1 && /2 autorizzazioni della società tolte/.test(regX[0].dettaglio), regX[0] && regX[0].dettaglio);

    console.log('\nautorizzazione della società: ' + passate + ' verifiche passate' + (fallite ? ', ' + fallite + ' FALLITE' : ''));
    process.exit(fallite ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
