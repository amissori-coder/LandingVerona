/* ============================================================
   PROVE - le procedure che per una societa' non si svolgono
   ------------------------------------------------------------
       node prove/circ-non-svolte.prove.js

   Niente da installare e niente rete: Firestore e' finto
   (prove/circ-finti.js), il codice provato e' quello vero.

   COSA DIMOSTRANO
     - un'area delle circolarizzazioni si segna «non si svolge»
       per l'incarico e per l'esercizio solo con le note, e solo da
       chi ci lavora (non dal partner in sola visualizzazione, non
       da chi non c'entra);
     - l'elenco degli incarichi e la pagina dell'incarico la
       mostrano con le note, chi e quando;
     - nell'area chiusa non si preparano lettere per quell'esercizio
       (per un altro esercizio si'); non si chiude un'area che ha
       gia' lettere per l'esercizio;
     - riaperta, le lettere si preparano di nuovo;
     - ogni cambio (e solo quello) lascia una voce nel registro
       dell'incarico, con le note;
     - la verifica di magazzino che non si svolge porta le note
       anche nel riepilogo dell'elenco.
   ============================================================ */
'use strict';

const F = require('./circ-finti');
F.orologioFinto('2026-12-14T10:00:00+01:00');
const { dati } = F;

const NS = require('../lib/circ-non-svolte');
const api = require('../api/circolarizzazioni');

const persone = [
    { id: 'p1', nome: 'Rossi', nomeProprio: 'Marta', email: 'marta@studio.it', attivo: true },
    { id: 'p2', nome: 'Bianchi', nomeProprio: 'Luca', email: 'luca@studio.it', attivo: true },
    { id: 'p3', nome: 'Verdi', nomeProprio: 'Anna', email: 'anna@studio.it', attivo: true },
    { id: 'p4', nome: 'Neri', nomeProprio: 'Giulia', email: 'giulia@studio.it', attivo: true, equityPartner: true }
];
const incarichi = [
    { id: 'inc-alfa', cliente: 'ALFA SERVIZI SRL', stato: 'attivo', regione: 'Lazio', respIncarico: 'Verdi', team: 'Rossi' },
    { id: 'inc-beta', cliente: 'BETA TESSILE SPA', stato: 'attivo', regione: 'Veneto', respIncarico: 'Verdi', team: 'Bianchi' }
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
async function chiama(chi, corpo) {
    let st = 200, r = null;
    const res = { setHeader() { }, status(s) { st = s; return res; }, json(j) { r = j; return res; }, end() { return res; } };
    await api({ method: 'POST', headers: {}, body: Object.assign({ idToken: chi }, corpo) }, res);
    return Object.assign({ http: st }, r);
}
const segna = (chi, campi) => chiama(chi, Object.assign({ azione: 'non-svolta', incaricoId: 'inc-alfa', ambito: 'clientiFornitori', nonSvolta: true }, campi || {}));
// una lettera mandata da un altro soggetto: si registra senza PDF e senza PEC
const lettera = (chi, campi) => chiama(chi, Object.assign({ azione: 'crea', incaricoId: 'inc-alfa', destinatario: 'Cliente Uno S.r.l.', categoria: 'cliente', bilancio: '2026-12-31', esterna: { tipo: 'gruppo', nome: 'EY S.p.A.' } }, campi || {}));
const voci = azione => [...dati.keys()].filter(k => /^circRegistro\//.test(k)).map(k => dati.get(k)).filter(v => !azione || v.azione === azione);
const NOTE = 'La società non ha crediti verso clienti né debiti verso fornitori rilevanti: incassa tutto alla consegna.';

(async () => {
    /* ============ 1. l'esercizio ============ */
    verifica('a dicembre l\'esercizio è quello dell\'anno', NS.esercizioCorrente() === 2026);
    verifica('l\'esercizio di una lettera è l\'anno del bilancio', NS.esercizioDiBilancio('2025-12-31') === 2025 && NS.esercizioDiBilancio('') === 0);

    /* ============ 2. chi la segna, e con quali dati ============ */
    let r = await segna('marta@studio.it', { note: '   ' });
    verifica('senza note non si segna', r.http === 400 && /note/.test(r.msg) && voci('procedura-non-svolta').length === 0, r);
    r = await segna('marta@studio.it', { ambito: 'inventato', note: NOTE });
    verifica('un\'area che non esiste è respinta', r.http === 400, r);
    r = await segna('giulia@studio.it', { note: NOTE });
    verifica('il partner in sola visualizzazione non la segna', r.http === 403 && /sola visualizzazione/.test(r.msg), r);
    r = await segna('luca@studio.it', { note: NOTE });
    verifica('chi è in un altro team non la segna', r.http === 403, r);
    r = await segna('marta@studio.it', { note: NOTE });
    const segno = r.ok && r.nonSvolte && r.nonSvolte.clientiFornitori;
    verifica('il team la segna, con le note, chi e quando', r.ok && r.esercizio === 2026 && segno && segno.note === NOTE && segno.da === 'marta@studio.it' && segno.il === Date.now() && !r.nonSvolte.obbligatorie, r);
    verifica('un documento per incarico, area ed esercizio', dati.has('circNonSvolte/inc-alfa~clientiFornitori~2026'));
    const v = voci('procedura-non-svolta');
    verifica('nel registro dell\'incarico, con l\'area e le note', v.length === 1 && v[0].incaricoId === 'inc-alfa' && v[0].ambito === 'clientiFornitori' && v[0].cliente === 'ALFA SERVIZI SRL'
        && /non si svolge/.test(v[0].dettaglio) && v[0].dettaglio.indexOf('incassa tutto alla consegna') >= 0 && v[0].campi.some(c => c.campo === 'Note' && c.dopo === NOTE), v);
    r = await segna('marta@studio.it', { note: NOTE });
    verifica('segnata di nuovo uguale non cambia niente e non scrive nel registro', r.ok && voci('procedura-non-svolta').length === 1, r);

    /* ============ 3. dove si vede ============ */
    let st = await chiama('marta@studio.it', { azione: 'stato' });
    const alfa = st.ok && st.incarichi.find(i => i.id === 'inc-alfa');
    verifica('nell\'elenco degli incarichi, con le note', st.esercizio === 2026 && alfa && alfa.nonSvolte && alfa.nonSvolte.clientiFornitori.note === NOTE, st.incarichi);
    st = await chiama('giulia@studio.it', { azione: 'stato' });
    const beta = st.incarichi.find(i => i.id === 'inc-beta');
    verifica('il partner la vede; l\'incarico che non ce l\'ha non ha niente', st.incarichi.find(i => i.id === 'inc-alfa').nonSvolte.clientiFornitori.note === NOTE && beta && beta.nonSvolte === null);
    r = await chiama('anna@studio.it', { azione: 'elenco', incaricoId: 'inc-alfa' });
    verifica('e nella pagina dell\'incarico', r.ok && r.esercizio === 2026 && r.nonSvolte.clientiFornitori.nome === 'marta', r);

    /* ============ 4. le lettere ============ */
    r = await lettera('marta@studio.it');
    verifica('nell\'area chiusa non si prepara una lettera per quell\'esercizio', r.http === 409 && /non si svolge/.test(r.msg) && /riaprila/.test(r.msg), r);
    r = await lettera('marta@studio.it', { bilancio: '2025-12-31' });
    verifica('per un altro esercizio sì', r.ok && r.esterna, r);
    r = await lettera('marta@studio.it', { categoria: 'banca', destinatario: 'Banca Uno S.p.A.' });
    verifica('nell\'altra area sì', r.ok, r);
    r = await segna('marta@studio.it', { ambito: 'obbligatorie', note: 'Prova' });
    verifica('non si chiude un\'area che ha già lettere per l\'esercizio', r.http === 409 && /una lettera/.test(r.msg) && /annullale/.test(r.msg), r);

    /* ============ 5. riaperta ============ */
    r = await segna('anna@studio.it', { nonSvolta: false, note: '' });
    verifica('chi lavora sull\'incarico la riapre', r.ok && !r.nonSvolte.clientiFornitori && !dati.has('circNonSvolte/inc-alfa~clientiFornitori~2026'), r);
    const v2 = voci('procedura-non-svolta');
    verifica('e il registro lo dice, con il prima', v2.length === 2 && v2.some(x => /si svolge di nuovo/.test(x.dettaglio) && x.campi.some(c => c.campo === 'Note' && c.prima === NOTE && c.dopo === 'vuoto')), v2);
    r = await segna('anna@studio.it', { nonSvolta: false });
    verifica('riaperta di nuovo non scrive niente', r.ok && voci('procedura-non-svolta').length === 2);
    r = await lettera('marta@studio.it');
    verifica('riaperta, la lettera si prepara', r.ok && r.esterna, r);
    r = await chiama('anna@studio.it', { azione: 'registro', incaricoId: 'inc-alfa' });
    verifica('il registro delle circolarizzazioni dell\'incarico ha le voci', r.ok && r.voci.filter(x => x.azione === 'procedura-non-svolta').length === 2, r.voci && r.voci.map(x => x.azione));

    /* ============ 6. la verifica di magazzino ============ */
    r = await chiama('marta@studio.it', { azione: 'magazzino-salva', incaricoId: 'inc-alfa', esercizio: 2026, modifica: { cosa: 'applicabile', nonApplicabile: true, motivo: 'Società di servizi: non ha rimanenze di magazzino' } });
    verifica('la verifica di magazzino non si svolge, con le note', r.ok && r.scheda.nonApplicabile.motivo === 'Società di servizi: non ha rimanenze di magazzino', r);
    st = await chiama('marta@studio.it', { azione: 'magazzino-stato' });
    const m = st.incarichi.find(i => i.id === 'inc-alfa').magazzino;
    verifica('e l\'elenco ha le note, chi e quando', m.nonApplicabile === true && m.nonApplicabileNote === 'Società di servizi: non ha rimanenze di magazzino' && m.nonApplicabileDa === 'marta' && m.nonApplicabileIl === Date.now(), m);
    const vm = voci('magazzino-applicabile');
    verifica('il registro di magazzino dice «non si svolge», con le note', vm.length === 1 && /non si svolge/.test(vm[0].dettaglio) && vm[0].campi.some(c => c.campo === 'Note'), vm);
    r = await chiama('marta@studio.it', { azione: 'magazzino-salva', incaricoId: 'inc-alfa', esercizio: 2026, modifica: { cosa: 'applicabile', nonApplicabile: true, motivo: '' } });
    verifica('senza note la verifica di magazzino resta com\'è', r.http === 400 && /note/.test(r.msg), r);

    console.log('\nprocedure che non si svolgono: ' + passate + ' verifiche passate' + (fallite ? ', ' + fallite + ' FALLITE' : ''));
    process.exit(fallite ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
