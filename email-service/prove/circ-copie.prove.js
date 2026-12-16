/* ============================================================
   PROVE - copie, inoltri e indirizzi per la risposta di un
   incarico (per tutti gli incarichi)
   ------------------------------------------------------------
       node prove/circ-copie.prove.js

   Niente da installare e niente rete: Firestore, il server di
   posta e la casella PEC sono finti (prove/circ-finti.js), il
   codice provato e' quello vero.

   COSA DIMOSTRANO
     - si usano solo negli incarichi in cui l'amministratore li ha
       attivati (gli altri restano con la gestione normale): li attiva
       e disattiva solo lui, e resta nel registro;
     - chi lavora sull'incarico imposta chi va in copia, a chi si
       inoltrano le risposte e, per tipologia, l'altro indirizzo a
       cui chiedere la risposta; chi ha la sola visualizzazione e chi
       non c'entra no; indirizzi sbagliati, troppi o tipologie
       inventate sono respinti; ogni cambio va nel registro;
     - la lettera fissa copie e indirizzo quando e' preparata: la PEC
       parte con le copie, al primo invio e ai solleciti, e il testo
       chiede di rispondere anche all'altro indirizzo (solo per la
       sua tipologia); l'anteprima lo mostra;
     - le ricevute di consegna e di mancata consegna di chi e' in
       copia non cambiano la lettera (la mancata consegna e' un
       avviso fra gli errori);
     - un messaggio di chi e' in copia resta sulla lettera ma non e'
       la risposta: i solleciti restano, niente avviso, niente inoltro;
     - la risposta del destinatario si inoltra agli indirizzi
       indicati anche se l'incarico non e' "per conto di";
     - cambiare l'impostazione vale per le lettere nuove; l'incarico
       senza impostazione resta come prima.
   ============================================================ */
'use strict';

const F = require('./circ-finti');
F.orologioFinto('2027-01-11T10:00:00+01:00');
const { dati, posta, notizie, inoltri, ricevuta, risposta, avanti } = F;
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
F.autorizzaIncarichi();     // le PEC partono solo con l'autorizzazione verificata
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
const scheda = id => DATI.leggi(F.db, id);
const rifDi = m => String(m.messageId).replace(/[<>]/g, '');
const registro = azione => [...dati.keys()].filter(k => /^circRegistro\//.test(k)).map(k => dati.get(k)).filter(v => v.azione === azione);
const EY = 'revisore.gruppo@ey-prova.it', ORGANO = 'organo.controllo@legalmail-prova.it', LEGALI = 'conferme@bc-prova.it';

(async () => {
    /* ============ 0. l'attivazione, solo dell'amministratore ============ */
    const imposta = (chi, copie, inc) => chiama(chi, { azione: 'copie', incaricoId: inc || 'inc-alfa', copie: copie });
    const attiva = (chi, si, inc) => chiama(chi, { azione: 'copie-attiva', incaricoId: inc || 'inc-alfa', attive: si });
    let r = await imposta('marta@studio.it', { cc: [EY] });
    verifica('finché non sono attivi il team non imposta niente', r.http === 403 && /amministratore/.test(r.msg), r);
    let st = await chiama('marta@studio.it', { azione: 'stato' });
    verifica('e l\'incarico ha la gestione normale', !st.incarichi.find(i => i.id === 'inc-alfa').copieAttive && !st.incarichi.find(i => i.id === 'inc-alfa').copie);
    r = await attiva('marta@studio.it', true);
    verifica('il team non li attiva', r.http === 403, r);
    r = await attiva('giulia@studio.it', true);
    verifica('il partner nemmeno', r.http === 403, r);
    r = await attiva('admin@studio.it', true);
    verifica('l\'amministratore li attiva', r.ok && r.copieAttive === true, r);
    const regA = registro('copie-attivate');
    verifica('nel registro dell\'incarico', regA.length === 1 && regA[0].incaricoId === 'inc-alfa' && regA[0].campi[0].prima === 'non attivi' && regA[0].campi[0].dopo === 'attivi', regA);
    r = await attiva('admin@studio.it', true);
    verifica('attivarli di nuovo non scrive niente', r.ok && registro('copie-attivate').length === 1);
    st = await chiama('marta@studio.it', { azione: 'stato' });
    const alfaA = st.incarichi.find(i => i.id === 'inc-alfa');
    verifica('attivi e ancora vuoti', alfaA.copieAttive === true && alfaA.copie.cc.length === 0 && Object.keys(alfaA.copie.rispondi).length === 0, alfaA);

    /* ============ 1. chi imposta, e che cosa ============ */
    r = await imposta('marta@studio.it', { cc: 'non-e-un-indirizzo' });
    verifica('un indirizzo sbagliato è respinto', r.http === 400 && /non valido/.test(r.msg), r);
    r = await imposta('marta@studio.it', { cc: ['a@x.it', 'b@x.it', 'c@x.it', 'd@x.it', 'e@x.it', 'f@x.it'] });
    verifica('più di cinque indirizzi in copia sono respinti', r.http === 400 && /cinque|5/.test(r.msg), r);
    r = await imposta('marta@studio.it', { rispondi: { inventata: ORGANO } });
    verifica('una tipologia inventata è respinta', r.http === 400, r);
    r = await imposta('luca@studio.it', { cc: [EY] });
    verifica('chi non lavora sull\'incarico non lo imposta', r.http === 403, r);
    r = await imposta('giulia@studio.it', { cc: [EY] });
    verifica('il partner in sola visualizzazione nemmeno', r.http === 403 && /sola visualizzazione/.test(r.msg), r);
    verifica('niente nel registro finora', registro('copie-incarico').length === 0);
    r = await imposta('marta@studio.it', { cc: 'Revisore.Gruppo@EY-prova.it', inoltro: [EY], rispondi: { banca: ORGANO, factor: ORGANO, legale: LEGALI } });
    verifica('il team lo imposta: indirizzi in minuscolo', r.ok && r.copie.cc.join() === EY && r.copie.inoltro.join() === EY && r.copie.rispondi.banca === ORGANO && r.copie.rispondi.legale === LEGALI && !r.copie.rispondi.cliente, r);
    const reg = registro('copie-incarico');
    verifica('nel registro dell\'incarico, campo per campo', reg.length === 1 && reg[0].incaricoId === 'inc-alfa' && reg[0].campi.some(c => c.campo === 'In copia a ogni lettera' && c.dopo === EY)
        && reg[0].campi.some(c => c.campo === 'Rispondere anche a (Istituti di credito)' && c.dopo === ORGANO) && reg[0].campi.length === 5, reg[0] && reg[0].campi);
    r = await imposta('marta@studio.it', { cc: [EY], inoltro: [EY], rispondi: { banca: ORGANO, factor: ORGANO, legale: LEGALI } });
    verifica('salvato uguale non scrive di nuovo nel registro', r.ok && registro('copie-incarico').length === 1);
    st = await chiama('marta@studio.it', { azione: 'stato' });
    verifica('l\'incarico la porta nello stato', st.incarichi.find(i => i.id === 'inc-alfa').copie.cc.join() === EY);
    st = await chiama('giulia@studio.it', { azione: 'stato' });
    verifica('chi ha la sola visualizzazione la vede; l\'incarico senza impostazione non ha niente', st.incarichi.find(i => i.id === 'inc-alfa').copie.rispondi.legale === LEGALI && !st.incarichi.find(i => i.id === 'inc-beta').copie);

    /* ============ 2. la lettera la fissa, la PEC parte con le copie ============ */
    const an = await chiama('marta@studio.it', { azione: 'anteprima', incaricoId: 'inc-alfa', passo: 'primo', destinatario: 'Banca Uno S.p.A.', categoria: 'banca', bilancio: '2026-12-31' });
    verifica('l\'anteprima mostra chi è in copia e chiede la risposta anche all\'organo', an.ok && an.copia.join() === EY && an.html.indexOf(ORGANO) >= 0 && an.testo.indexOf('inviandola anche all\'indirizzo ' + ORGANO) >= 0, an.copia);
    const anC = await chiama('marta@studio.it', { azione: 'anteprima', incaricoId: 'inc-alfa', passo: 'primo', destinatario: 'Cliente Uno', categoria: 'cliente', bilancio: '2026-12-31' });
    verifica('per una tipologia senza indirizzo, nel testo niente', anC.ok && anC.testo.indexOf('inviandola anche') < 0);
    const lb = await nuova('marta@studio.it', 'inc-alfa');
    const lc = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Cliente Uno S.r.l.', pec: 'cliente.uno@pec.it', categoria: 'cliente', saldo: '1000' });
    const lx = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Il revisore del gruppo', pec: EY, categoria: 'altro' });
    const lbeta = await nuova('luca@studio.it', 'inc-beta');
    const lf = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Factor Uno S.p.A.', pec: 'factor.uno@pec.it', categoria: 'factor' });
    verifica('cinque lettere pronte', lb.ok && lc.ok && lx.ok && lbeta.ok && lf.ok, [lb, lc, lx, lbeta, lf].map(x => x.msg || x.ok));
    let sb = await scheda(lb.id);
    verifica('la lettera fissa copie e indirizzo per la sua tipologia', sb.copie && sb.copie.cc.join() === EY && sb.copie.rispondi === ORGANO, sb.copie);
    verifica('la lettera del cliente: copia sì, indirizzo no', (await scheda(lc.id)).copie.rispondi === '' && (await scheda(lc.id)).copie.cc.join() === EY);
    verifica('chi è già destinatario non va anche in copia', !(await scheda(lx.id)).copie || (await scheda(lx.id)).copie.cc.length === 0);
    verifica('l\'incarico senza impostazione: niente', !(await scheda(lbeta.id)).copie);
    const est = await chiama('marta@studio.it', { azione: 'crea', incaricoId: 'inc-alfa', destinatario: 'Banca Due', categoria: 'banca', bilancio: '2026-12-31', esterna: { tipo: 'gruppo', nome: 'EY S.p.A.' } });
    verifica('la lettera mandata da altri non ha copie', est.ok && !(await scheda(est.id)).copie, est);

    const p0 = posta.length;
    await giroProgrammato();
    const partite = posta.slice(p0);
    const pecB = partite.find(m => m.to === 'banca.uno@pec.it' && /ALFA/.test(m.subject)), pecC = partite.find(m => m.to === 'cliente.uno@pec.it');
    const pecX = partite.find(m => m.to === EY), pecBeta = partite.find(m => m.to === 'banca.uno@pec.it' && /BETA/.test(m.subject));
    verifica('partono tutte', partite.length === 5 && pecB && pecC && pecX && pecBeta, partite.map(m => m.to + ' ' + m.subject));
    verifica('la PEC parte con la copia', pecB.cc === EY && pecC.cc === EY, [pecB.cc, pecC.cc]);
    verifica('quella al revisore del gruppo e quella dell\'altro incarico senza copia', !pecX.cc && !pecBeta.cc, [pecX.cc, pecBeta.cc]);
    verifica('il testo chiede di rispondere anche all\'organo, solo nella lettera della banca', pecB.text.indexOf('inviandola anche all\'indirizzo ' + ORGANO) >= 0 && pecB.html.indexOf(ORGANO) >= 0 && pecC.text.indexOf('inviandola anche') < 0 && pecBeta.text.indexOf('inviandola anche') < 0);

    /* ============ 3. le ricevute di chi è in copia ============ */
    ricevuta('accettazione', rifDi(pecB), {});
    ricevuta('avvenuta-consegna', rifDi(pecB), { consegna: EY });
    r = await chiama('marta@studio.it', { azione: 'controlla' });
    sb = await scheda(lb.id);
    verifica('la consegna alla copia non fa consegnata la lettera', sb.stato !== 'consegnata' && !sb.passi.primo.consegnata, [sb.stato, sb.passi.primo]);
    ricevuta('avvenuta-consegna', rifDi(pecB), { consegna: 'banca.uno@pec.it' });
    await chiama('marta@studio.it', { azione: 'controlla' });
    sb = await scheda(lb.id);
    verifica('quella al destinatario sì', sb.stato === 'consegnata' && sb.passi.primo.consegnata, sb.stato);
    ricevuta('errore-consegna', rifDi(pecB), { consegna: EY, errore: 'no-dest', erroreEsteso: '5.1.1 casella inesistente' });
    await chiama('marta@studio.it', { azione: 'controlla' });
    sb = await scheda(lb.id);
    verifica('la mancata consegna alla copia non cambia la lettera', sb.stato === 'consegnata' && !sb.passi.primo.problema, [sb.stato, sb.passi.primo.problema]);
    const err = [...dati.keys()].filter(k => /^circErrori\//.test(k)).map(k => dati.get(k)).find(e => /^copia~/.test(e.chiave));
    verifica('ed è un avviso fra gli errori, con l\'indirizzo', err && err.gravita === 'avviso' && err.pec === EY && /in copia/.test(err.dettaglio), err);
    ricevuta('accettazione', rifDi(pecC), {});
    ricevuta('errore-consegna', rifDi(pecC), { consegna: 'cliente.uno@pec.it', errore: 'no-dest', erroreEsteso: '5.1.1 casella inesistente' });
    await chiama('marta@studio.it', { azione: 'controlla' });
    verifica('la mancata consegna al destinatario resta un problema della lettera', !!(await scheda(lc.id)).passi.primo.problema);

    /* ============ 4. un messaggio di chi è in copia non è la risposta ============ */
    const n0 = notizie.length;
    risposta({ da: EY, oggetto: 'R: ' + pecB.subject, inRisposta: rifDi(pecB), testo: 'Ricevuto, grazie.' });
    await chiama('marta@studio.it', { azione: 'controlla' });
    sb = await scheda(lb.id);
    verifica('resta sulla lettera, segnato come della copia', sb.risposte.length === 1 && sb.risposte[0].copia === true && sb.risposte[0].da === EY, sb.risposte);
    verifica('ma non è la risposta: i solleciti restano', !sb.risposta && sb.passi.sollecito1.stato === 'programmato' && sb.stato === 'consegnata', [sb.risposta, sb.passi.sollecito1.stato]);
    await giroProgrammato();
    verifica('niente avviso a chi ha preparato la lettera e niente inoltro', !notizie.slice(n0).some(m => /risposta/i.test(m.subject || '')) && ![...dati.keys()].some(k => /^circInoltri\//.test(k)));

    /* ============ 5. la risposta del destinatario si inoltra ============ */
    const rB = risposta({ da: 'banca.uno@pec.it', oggetto: 'R: ' + pecB.subject, inRisposta: rifDi(pecB), testo: 'Confermiamo i saldi al 31/12/2026.' });
    await chiama('marta@studio.it', { azione: 'controlla' });
    sb = await scheda(lb.id);
    verifica('la risposta del destinatario ferma i solleciti', sb.stato === 'risposta' && sb.passi.sollecito1.stato === 'bloccato');
    const i0 = inoltri.length;
    await giroProgrammato();
    const em = inoltri.slice(i0);
    verifica('si inoltra al revisore del gruppo, anche senza «per conto di»', em.length === 1 && em[0].to === EY && /inviata a mezzo PEC da Revilaw S\.p\.A\./.test(em[0].text), em.map(m => [m.to, m.subject]));
    verifica('con l\'allegato vero', em[0] && (em[0].attachments || []).some(a => a.filename === 'Risposta firmata.pdf' && Buffer.from(a.content).equals(rB.pdf)));
    verifica('e resta nel registro', registro('risposta-inoltrata').length === 1 && registro('risposta-inoltrata')[0].dettaglio.indexOf(EY) >= 0 && !/\(\)/.test(registro('risposta-inoltrata')[0].dettaglio));

    /* ============ 6. cambiare l'impostazione vale per le lettere nuove ============ */
    r = await imposta('anna@studio.it', { cc: [], inoltro: [EY], rispondi: { legale: LEGALI } });
    verifica('il responsabile dell\'incarico toglie la copia e l\'indirizzo delle banche', r.ok && r.copie.cc.length === 0 && !r.copie.rispondi.banca && r.copie.rispondi.legale === LEGALI, r.copie);
    verifica('nel registro, con il prima', registro('copie-incarico').length === 2 && registro('copie-incarico')[1].campi.some(c => c.campo === 'In copia a ogni lettera' && c.prima === EY && c.dopo === 'nessuno'));
    const lnuova = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Banca Tre S.p.A.', pec: 'banca.tre@pec.it' });
    verifica('la lettera nuova non ha più copie', lnuova.ok && !(await scheda(lnuova.id)).copie, (await scheda(lnuova.id)).copie);
    // il sollecito della lettera al factor (preparata prima) parte ancora con la copia e con l'indirizzo per la risposta
    avanti(8 * GIORNO + 2 * ORA);
    const p1 = posta.length;
    await giroProgrammato();
    const sol = posta.slice(p1).find(m => m.to === 'factor.uno@pec.it');
    verifica('il sollecito della lettera già preparata parte con la copia', !!sol && sol.cc === EY && /sollecito/i.test(sol.subject) && sol.text.indexOf('inviandola anche all\'indirizzo ' + ORGANO) >= 0, posta.slice(p1).map(m => [m.to, m.cc, m.subject]));
    verifica('la lettera con la consegna non riuscita non manda solleciti', !posta.slice(p1).some(m => m.to === 'cliente.uno@pec.it'));
    r = await imposta('anna@studio.it', { cc: [], inoltro: [], rispondi: {} });
    st = await chiama('anna@studio.it', { azione: 'stato' });
    const vuote = st.incarichi.find(i => i.id === 'inc-alfa').copie;
    verifica('tutto vuoto toglie i valori (restano attivi)', r.ok && r.copie === null && vuote.cc.length === 0 && vuote.inoltro.length === 0 && Object.keys(vuote.rispondi).length === 0, vuote);

    /* ============ 7. disattivati: si torna alla gestione normale ============ */
    await imposta('anna@studio.it', { cc: [EY], inoltro: [EY], rispondi: { banca: ORGANO } });
    r = await attiva('admin@studio.it', false);
    verifica('l\'amministratore li disattiva', r.ok && r.copieAttive === false && registro('copie-attivate').length === 2 && registro('copie-attivate')[1].campi[0].dopo === 'non attivi');
    st = await chiama('marta@studio.it', { azione: 'stato' });
    verifica('l\'incarico torna alla gestione normale', !st.incarichi.find(i => i.id === 'inc-alfa').copieAttive && !st.incarichi.find(i => i.id === 'inc-alfa').copie);
    r = await imposta('marta@studio.it', { cc: [EY] });
    verifica('e il team non li modifica più', r.http === 403);
    const lDopo = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Banca Cinque S.p.A.', pec: 'banca.cinque@pec.it' });
    verifica('la lettera nuova parte senza copie né indirizzo per la risposta, anche se i valori sono salvati', lDopo.ok && !(await scheda(lDopo.id)).copie);
    const p2 = posta.length;
    await giroProgrammato();
    const pecDopo = posta.slice(p2).find(m => m.to === 'banca.cinque@pec.it');
    verifica('e la PEC esce senza copia e senza «inviandola anche»', !!pecDopo && !pecDopo.cc && pecDopo.text.indexOf('inviandola anche') < 0);
    const i2 = inoltri.length;
    risposta({ da: 'banca.cinque@pec.it', oggetto: 'R: ' + pecDopo.subject, inRisposta: rifDi(pecDopo), testo: 'Confermiamo.' });
    await chiama('marta@studio.it', { azione: 'controlla' });
    await giroProgrammato();
    verifica('le risposte non si inoltrano più', inoltri.length === i2 && (await scheda(lDopo.id)).stato === 'risposta');
    r = await attiva('admin@studio.it', true);
    st = await chiama('marta@studio.it', { azione: 'stato' });
    verifica('riattivati, i valori salvati tornano', r.ok && st.incarichi.find(i => i.id === 'inc-alfa').copie.cc.join() === EY);

    console.log('\ncopie, inoltri e indirizzi per la risposta: ' + passate + ' verifiche passate' + (fallite ? ', ' + fallite + ' FALLITE' : ''));
    process.exit(fallite ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
