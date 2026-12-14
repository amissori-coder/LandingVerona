/* ============================================================
   PROVE - la verifica di magazzino, incarico per incarico
   ------------------------------------------------------------
       node prove/circ-magazzino.prove.js

   Niente da installare e niente rete: Firestore e' finto
   (prove/circ-finti.js), il codice provato e' quello vero.

   COSA DIMOSTRANO
     - vede la check list di un incarico chi ne vede le
       circolarizzazioni; la modifica chi ci lavora: il partner che
       non ha un ruolo la legge soltanto, come il coordinatore
       territoriale sugli incarichi delle sue regioni; chi non c'entra
       non la vede;
     - i passi si segnano fatti o non necessari (con il perche'), con
       chi e quando; quelli dei documenti si completano da soli quando
       i documenti arrivano; il depositario non serve se non ci sono
       merci presso terzi;
     - date, documenti e scelte sbagliate sono respinte;
     - ogni modifica (e solo quella che cambia qualcosa) lascia una
       voce nel registro, con il prima e il dopo;
     - i solleciti mandati dal team si segnano con i documenti
       sollecitati; l'incarico senza magazzino si segna con il motivo;
     - ogni esercizio ha la sua scheda; due modifiche insieme non si
       cancellano a vicenda.
   ============================================================ */
'use strict';

const F = require('./circ-finti');
F.orologioFinto('2026-12-06T10:00:00+01:00');
const { dati } = F;

const MAG = require('../lib/circ-magazzino');
const api = require('../api/circolarizzazioni');

const persone = [
    { id: 'p1', nome: 'Rossi', nomeProprio: 'Marta', email: 'marta@studio.it', attivo: true },
    { id: 'p2', nome: 'Bianchi', nomeProprio: 'Luca', email: 'luca@studio.it', attivo: true },
    { id: 'p3', nome: 'Verdi', nomeProprio: 'Anna', email: 'anna@studio.it', attivo: true },
    { id: 'p4', nome: 'Neri', nomeProprio: 'Giulia', email: 'giulia@studio.it', attivo: true, equityPartner: true },
    // coordina il Veneto: entra con il ruolo di accesso di coordinatore territoriale
    { id: 'p5', nome: 'Marrone', nomeProprio: 'Carla', email: 'carla@studio.it', attivo: true, coordinatore: true, regioniCoordinate: ['Veneto'] }
];
const incarichi = [
    { id: 'inc-alfa', cliente: 'ALFA MECCANICA SRL', stato: 'attivo', regione: 'Lazio', respIncarico: 'Verdi', team: 'Rossi' },
    { id: 'inc-beta', cliente: 'BETA TESSILE SPA', stato: 'attivo', regione: 'Veneto', respIncarico: 'Verdi', team: 'Bianchi' }
];
dati.set('archivio/incarichi', { json: JSON.stringify(incarichi) });
dati.set('archivio/persone', { json: JSON.stringify(persone) });
['marta', 'luca', 'anna', 'giulia'].forEach(n => dati.set('utenti/' + n + '@studio.it', { nome: n, ruolo: 'procuratore', attivo: true }));
dati.set('utenti/admin@studio.it', { nome: 'Amministratore', ruolo: 'admin', attivo: true });
dati.set('utenti/carla@studio.it', { nome: 'Carla Marrone', ruolo: 'coordinatore', attivo: true });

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
const salva = (chi, modifica, extra) => chiama(chi, Object.assign({ azione: 'magazzino-salva', incaricoId: 'inc-alfa', esercizio: 2026, modifica: modifica }, extra || {}));
const voci = azione => [...dati.keys()].filter(k => /^circRegistro\//.test(k)).map(k => dati.get(k)).filter(v => !azione || v.azione === azione);
const passo = (sch, n) => sch.passi.find(p => p.n === n);
const richiesta = (sch, id) => sch.richieste.find(r => r.id === id);

(async () => {
    /* ============ 1. le definizioni e l'esercizio ============ */
    verifica('29 passi: il modulo per i controlli di qualità (passo 30) non c\'è', MAG.PASSI.length === 29 && MAG.PASSI.every((p, i) => p.n === i + 1) && !MAG.PASSI.some(p => /modulo/i.test(p.testo)));
    verifica('ogni documento chiesto sta in un passo', MAG.RICHIESTE.every(r => MAG.PASSI.some(p => (p.richieste || []).indexOf(r.id) >= 0 && p.n === r.passo)));
    verifica('a dicembre l\'esercizio è quello dell\'anno', MAG.esercizioCorrente() === 2026);
    F.orologioFinto('2027-03-10T10:00:00+01:00');
    verifica('fino ad agosto vale l\'anno prima', MAG.esercizioCorrente() === 2026);
    F.orologioFinto('2026-12-06T10:00:00+01:00');

    /* ============ 2. chi vede che cosa ============ */
    let st = await chiama('marta@studio.it', { azione: 'magazzino-stato' });
    verifica('il team vede i suoi incarichi, senza check list ancora', st.ok && st.esercizio === 2026 && st.incarichi.length === 1 && st.incarichi[0].id === 'inc-alfa' && st.incarichi[0].magazzino === null, st);
    verifica('con le definizioni dei passi e dei documenti', st.passi.length === 29 && st.richieste.length === 11 && st.fasi.length === 4 && st.esercizi.indexOf(2026) >= 0);
    const stLuca = await chiama('luca@studio.it', { azione: 'magazzino-stato' });
    verifica('chi è in un altro team non vede Alfa', stLuca.ok && stLuca.incarichi.map(i => i.id).join() === 'inc-beta');
    const stGiulia = await chiama('giulia@studio.it', { azione: 'magazzino-stato' });
    verifica('il partner vede tutti gli incarichi, in sola visualizzazione', stGiulia.ok && stGiulia.incarichi.length === 2 && stGiulia.incarichi.every(i => i.soloLettura));
    const stAdmin = await chiama('admin@studio.it', { azione: 'magazzino-stato' });
    verifica('l\'amministratore vede tutto e ci lavora', stAdmin.ok && stAdmin.incarichi.length === 2 && stAdmin.incarichi.every(i => !i.soloLettura) && stAdmin.profilo.admin);

    let r = await chiama('luca@studio.it', { azione: 'magazzino-incarico', incaricoId: 'inc-alfa' });
    verifica('chi non c\'entra non apre la scheda', r.http === 403, r);
    r = await salva('luca@studio.it', { cosa: 'passo', n: 1, stato: 'fatto' });
    verifica('e non la modifica', r.http === 403 && voci().length === 0, r);
    r = await salva('giulia@studio.it', { cosa: 'passo', n: 1, stato: 'fatto' });
    verifica('il partner senza ruolo non la modifica', r.http === 403 && /sola visualizzazione/.test(r.msg) && voci().length === 0, r);
    r = await chiama('giulia@studio.it', { azione: 'magazzino-incarico', incaricoId: 'inc-alfa' });
    verifica('ma la legge', r.ok && r.incarico.soloLettura && r.scheda.esiste === false && r.scheda.passi.length === 29, r);
    const stCarla = await chiama('carla@studio.it', { azione: 'magazzino-stato' });
    verifica('il coordinatore territoriale vede gli incarichi delle sue regioni, in sola visualizzazione', stCarla.ok && stCarla.incarichi.map(i => i.id).join() === 'inc-beta' && stCarla.incarichi[0].soloLettura === true && stCarla.incarichi[0].territorio === true
        && stCarla.profilo.territorio.vede === true && stCarla.profilo.territorio.regioni.join() === 'Veneto', stCarla.incarichi);
    r = await chiama('carla@studio.it', { azione: 'magazzino-incarico', incaricoId: 'inc-beta' });
    verifica('ne legge la check list', r.ok && r.incarico.soloLettura && r.scheda.passi.length === 29, r);
    r = await chiama('carla@studio.it', { azione: 'magazzino-salva', incaricoId: 'inc-beta', esercizio: 2026, modifica: { cosa: 'passo', n: 1, stato: 'fatto' } });
    verifica('ma non la modifica', r.http === 403 && /sola visualizzazione/.test(r.msg) && voci().length === 0, r);
    r = await chiama('carla@studio.it', { azione: 'magazzino-incarico', incaricoId: 'inc-alfa' });
    verifica('e non apre quella di un incarico fuori dal suo territorio', r.http === 403, r);
    r = await chiama(null, { azione: 'magazzino-stato' });
    verifica('senza accesso niente', r.http === 401);

    /* ============ 3. i passi ============ */
    r = await salva('marta@studio.it', { cosa: 'passo', n: 1, stato: 'fatto', data: '2026-12-02', testo: 'mario.bianchi@alfa.it', nota: 'Con i quattro allegati' });
    verifica('il team segna l\'email inviata', r.ok && passo(r.scheda, 1).stato === 'fatto' && passo(r.scheda, 1).data === '2026-12-02' && passo(r.scheda, 1).testo === 'mario.bianchi@alfa.it', r);
    verifica('con chi e quando', passo(r.scheda, 1).da === 'marta@studio.it' && passo(r.scheda, 1).il === Date.now() && /Marta|marta/.test(passo(r.scheda, 1).nome), passo(r.scheda, 1));
    let v = voci('magazzino-modifica');
    verifica('nel registro: chi, l\'area, il passo e il prima e dopo', v.length === 1 && v[0].da === 'marta@studio.it' && v[0].ambito === 'magazzino' && v[0].incaricoId === 'inc-alfa' && /Esercizio 2026 · Passo 1/.test(v[0].dettaglio)
        && v[0].campi.some(c => c.campo === 'Stato' && c.prima === 'da fare' && c.dopo === 'fatto') && v[0].campi.some(c => c.campo === 'Inviata il' && c.dopo === '02/12/2026') && v[0].dati.esercizio === 2026, v);
    r = await salva('marta@studio.it', { cosa: 'passo', n: 1, stato: 'fatto', data: '2026-12-02', testo: 'mario.bianchi@alfa.it', nota: 'Con i quattro allegati' });
    verifica('salvare di nuovo la stessa cosa non scrive niente', r.ok && voci('magazzino-modifica').length === 1);
    r = await salva('anna@studio.it', { cosa: 'passo', n: 10, stato: 'nonServe' });
    verifica('«non necessario» vuole il perché', r.http === 400 && /perché/.test(r.msg), r);
    r = await salva('anna@studio.it', { cosa: 'passo', n: 10, stato: 'nonServe', nota: 'Già fatta in pianificazione' });
    verifica('la responsabile lo segna con il perché', r.ok && passo(r.scheda, 10).stato === 'nonServe' && passo(r.scheda, 10).da === 'anna@studio.it');
    r = await salva('marta@studio.it', { cosa: 'passo', n: 3, stato: 'fatto' });
    verifica('i passi dei documenti non si spuntano a mano', r.http === 400, r);
    r = await salva('marta@studio.it', { cosa: 'passo', n: 30, stato: 'fatto' });
    verifica('il passo 30 non esiste', r.http === 400);
    r = await salva('marta@studio.it', { cosa: 'passo', n: 11, stato: 'fatto', data: '2026-02-30' });
    verifica('una data che non esiste è respinta', r.http === 400);
    r = await salva('marta@studio.it', { cosa: 'passo', n: 11, stato: 'boh' });
    verifica('uno stato inventato è respinto', r.http === 400);
    r = await salva('marta@studio.it', { cosa: 'passo', n: 11, stato: 'fatto' }, { esercizio: 1999 });
    verifica('un esercizio fuori misura è respinto', r.http === 400);
    r = await salva('marta@studio.it', { cosa: 'passo', n: 11, stato: 'fatto', data: '2026-12-29', testo: 'Marta Rossi\u0007, Luca Bianchi', nota: 'x'.repeat(3000) });
    verifica('testi puliti e note tagliate', r.ok && passo(r.scheda, 11).testo === 'Marta Rossi , Luca Bianchi' && passo(r.scheda, 11).nota.length === 1000, passo(r.scheda, 11));
    r = await salva('marta@studio.it', { cosa: 'passo', n: 11, stato: '', data: '', testo: '', nota: '' });
    verifica('un passo si può rimettere da fare, e resta nel registro', r.ok && passo(r.scheda, 11).stato === '' && voci('magazzino-modifica').slice(-1)[0].campi.some(c => c.campo === 'Stato' && c.prima === 'fatto' && c.dopo === 'da fare'));

    /* ============ 4. dati dell'inventario e documenti ============ */
    r = await salva('marta@studio.it', { cosa: 'dati', campi: { inizio: '2026-12-30', fine: '2026-12-28' } });
    verifica('la fine prima dell\'inizio è respinta', r.http === 400, r);
    r = await salva('marta@studio.it', { cosa: 'dati', campi: { inizio: '2026-12-28' } });
    verifica('con la sola data di inizio il passo 2 è ancora aperto', r.ok && passo(r.scheda, 2).stato === '' && richiesta(r.scheda, 'date').stato === 'attesa');
    r = await salva('marta@studio.it', { cosa: 'dati', campi: { fine: '2026-12-30', luoghi: 'Via Roma 1, Verona', referente: 'Mario Bianchi' } });
    verifica('con le due date il passo 2 è fatto', r.ok && passo(r.scheda, 2).stato === 'fatto' && richiesta(r.scheda, 'date').stato === 'ricevuto' && r.scheda.dati.luoghi === 'Via Roma 1, Verona', r.scheda.dati);
    v = voci('magazzino-modifica').slice(-1)[0];
    verifica('nel registro le date in chiaro', v.campi.some(c => c.campo === 'Fine dell\'inventario' && c.prima === 'vuoto' && c.dopo === '30/12/2026'), v);
    r = await salva('marta@studio.it', { cosa: 'dati', campi: { merciTerzi: 'forse' } });
    verifica('una risposta inventata sulle merci presso terzi è respinta', r.http === 400);
    r = await salva('marta@studio.it', { cosa: 'dati', campi: { merciTerzi: 'no' } });
    verifica('senza merci presso terzi: passo 6 fatto e depositario non necessario', r.ok && passo(r.scheda, 6).stato === 'fatto' && passo(r.scheda, 7).stato === 'nonServe');
    r = await salva('marta@studio.it', { cosa: 'passo', n: 7, stato: 'fatto' });
    verifica('e il depositario non si spunta', r.http === 400);
    r = await salva('marta@studio.it', { cosa: 'dati', campi: { merciTerzi: 'si' } });
    verifica('con merci presso terzi il depositario torna da fare', r.ok && passo(r.scheda, 7).stato === '');
    r = await salva('marta@studio.it', { cosa: 'richiesta', id: 'procedura', stato: 'ricevuto' });
    verifica('documento ricevuto, con la data di oggi', r.ok && richiesta(r.scheda, 'procedura').stato === 'ricevuto' && richiesta(r.scheda, 'procedura').data === '2026-12-06' && passo(r.scheda, 3).stato === 'fatto');
    r = await salva('marta@studio.it', { cosa: 'richiesta', id: 'perizia', stato: 'nonServe', nota: 'Non prevista' });
    verifica('la perizia che non c\'è: il passo 5 non serve', r.ok && passo(r.scheda, 5).stato === 'nonServe');
    r = await salva('marta@studio.it', { cosa: 'richiesta', id: 'date', stato: 'ricevuto' });
    verifica('le date non si segnano come documento', r.http === 400);
    r = await salva('marta@studio.it', { cosa: 'richiesta', id: 'boh', stato: 'ricevuto' });
    verifica('un documento inventato è respinto', r.http === 400);
    r = await salva('marta@studio.it', { cosa: 'richiesta', id: 'attestazione', stato: 'ricevuto', data: '2027-01-20' });
    verifica('il passo 15 è in corso con una parte dei documenti', r.ok && passo(r.scheda, 15).stato === 'inCorso');
    for (const id of ['valorizzazione', 'bilancio', 'bolle', 'tabulati']) await salva('marta@studio.it', { cosa: 'richiesta', id: id, stato: 'ricevuto', data: '2027-01-20' });
    r = await salva('marta@studio.it', { cosa: 'richiesta', id: 'contabile', stato: 'nonServe', nota: 'La tiene la società' });
    verifica('e fatto quando sono arrivati tutti (o non servono)', r.ok && passo(r.scheda, 15).stato === 'fatto', passo(r.scheda, 15));
    const rie = r.scheda.riepilogo;
    verifica('il riepilogo conta passi e documenti', rie.passiTotali === 29 && rie.passiFatti === 7 && rie.documentiChiesti === 9 && rie.documentiArrivati === 8 && rie.inizio === '2026-12-28', rie);

    /* ============ 5. solleciti ============ */
    r = await chiama('marta@studio.it', { azione: 'magazzino-sollecito', incaricoId: 'inc-alfa', esercizio: 2026, richieste: [] });
    verifica('un sollecito senza documenti è respinto', r.http === 400);
    r = await chiama('marta@studio.it', { azione: 'magazzino-sollecito', incaricoId: 'inc-alfa', esercizio: 2026, richieste: ['planimetrie', 'boh', 'planimetrie'], nota: 'Mandato a Mario Bianchi' });
    verifica('il sollecito si segna con i documenti sollecitati', r.ok && r.scheda.solleciti.length === 1 && r.scheda.solleciti[0].richieste.join() === 'planimetrie' && r.scheda.solleciti[0].da === 'marta@studio.it', r.scheda && r.scheda.solleciti);
    v = voci('magazzino-sollecito');
    verifica('nel registro, con che cosa è stato sollecitato', v.length === 1 && /Planimetrie dei locali/.test(v[0].dettaglio) && /Mario Bianchi/.test(v[0].dettaglio) && v[0].ambito === 'magazzino', v);
    r = await chiama('giulia@studio.it', { azione: 'magazzino-sollecito', incaricoId: 'inc-alfa', esercizio: 2026, richieste: ['planimetrie'] });
    verifica('il partner in sola visualizzazione non segna solleciti', r.http === 403);
    r = await chiama('carla@studio.it', { azione: 'magazzino-sollecito', incaricoId: 'inc-beta', esercizio: 2026, richieste: ['planimetrie'] });
    verifica('e nemmeno il coordinatore sugli incarichi del territorio', r.http === 403 && /sola visualizzazione/.test(r.msg));

    /* ============ 6. l'elenco, gli esercizi, l'incarico senza magazzino ============ */
    st = await chiama('anna@studio.it', { azione: 'magazzino-stato' });
    const alfa = st.incarichi.find(i => i.id === 'inc-alfa');
    verifica('nell\'elenco il riepilogo di Alfa', alfa && alfa.magazzino && alfa.magazzino.passiFatti === 7 && alfa.magazzino.solleciti === 1 && alfa.magazzino.ultimoSollecito === Date.now(), alfa);
    st = await chiama('anna@studio.it', { azione: 'magazzino-stato', esercizio: 2025 });
    verifica('l\'esercizio prima ha la sua scheda, vuota', st.ok && st.esercizio === 2025 && st.incarichi.find(i => i.id === 'inc-alfa').magazzino === null);
    r = await chiama('admin@studio.it', { azione: 'magazzino-salva', incaricoId: 'inc-beta', esercizio: 2026, modifica: { cosa: 'applicabile', nonApplicabile: true } });
    verifica('l\'incarico senza magazzino vuole il motivo', r.http === 400);
    r = await chiama('admin@studio.it', { azione: 'magazzino-salva', incaricoId: 'inc-beta', esercizio: 2026, modifica: { cosa: 'applicabile', nonApplicabile: true, motivo: 'Società di servizi: non ha magazzino' } });
    verifica('l\'incarico senza magazzino si segna, con chi e quando', r.ok && r.scheda.nonApplicabile && r.scheda.nonApplicabile.motivo === 'Società di servizi: non ha magazzino' && r.scheda.nonApplicabile.da === 'admin@studio.it' && r.scheda.riepilogo.nonApplicabile);
    verifica('nel registro, con la sua operazione', voci('magazzino-applicabile').length === 1 && voci('magazzino-applicabile')[0].cliente === 'BETA TESSILE SPA');

    /* ============ 7. due modifiche insieme ============ */
    const insieme = await Promise.all([
        salva('marta@studio.it', { cosa: 'passo', n: 18, stato: 'fatto' }),
        salva('anna@studio.it', { cosa: 'passo', n: 19, stato: 'fatto' }),
        salva('marta@studio.it', { cosa: 'richiesta', id: 'planimetrie', stato: 'ricevuto' })
    ]);
    r = await chiama('anna@studio.it', { azione: 'magazzino-incarico', incaricoId: 'inc-alfa', esercizio: 2026 });
    verifica('tre modifiche insieme restano tutte', insieme.every(x => x.ok) && passo(r.scheda, 18).stato === 'fatto' && passo(r.scheda, 19).stato === 'fatto' && richiesta(r.scheda, 'planimetrie').stato === 'ricevuto' && passo(r.scheda, 18).da === 'marta@studio.it' && passo(r.scheda, 19).da === 'anna@studio.it');
    verifica('la scheda ricorda chi l\'ha aperta', r.scheda.creato && r.scheda.creato.da === 'marta@studio.it');

    /* ============ 8. i registri ============ */
    const diMag = voci().filter(x => x.ambito === 'magazzino');
    r = await chiama('anna@studio.it', { azione: 'magazzino-registro', incaricoId: 'inc-alfa' });
    verifica('il registro di magazzino dell\'incarico ha tutte le sue voci, dalla più recente', r.ok && r.voci.length === diMag.filter(x => x.incaricoId === 'inc-alfa').length && r.voci.length > 10 && r.voci.every(x => x.ambito === 'magazzino')
        && r.voci.every((x, i) => !i || r.voci[i - 1].quando >= x.quando), r.voci && r.voci.length);
    r = await chiama('luca@studio.it', { azione: 'magazzino-registro', incaricoId: 'inc-alfa' });
    verifica('chi non segue l\'incarico non lo legge', r.http === 403);
    r = await chiama('marta@studio.it', { azione: 'magazzino-registro' });
    verifica('quello di tutti gli incarichi solo chi vede tutto', r.http === 403);
    r = await chiama('admin@studio.it', { azione: 'magazzino-registro', limite: 5 });
    verifica('l\'amministratore lo legge a pagine', r.ok && r.voci.length === 5 && r.altre && r.voci.every(x => x.ambito === 'magazzino'), r);
    let tutteMag = r.voci.slice(), giri = 0;
    while (r.altre && giri++ < 20) { r = await chiama('admin@studio.it', { azione: 'magazzino-registro', limite: 5, prima: r.prima }); tutteMag = tutteMag.concat(r.voci.filter(x => !tutteMag.some(y => y.id === x.id))); }
    verifica('e le pagine portano tutte le voci', tutteMag.length === diMag.length, [tutteMag.length, diMag.length]);
    // il registro delle circolarizzazioni resta delle circolarizzazioni
    dati.set('circRegistro/pec-1', { quando: Date.now() - 86400000, da: 'marta@studio.it', nome: 'Marta Rossi', azione: 'lettera-creata', titolo: 'Lettera preparata', incaricoId: 'inc-alfa', cliente: 'ALFA MECCANICA SRL', ambito: 'obbligatorie' });
    r = await chiama('anna@studio.it', { azione: 'registro', incaricoId: 'inc-alfa' });
    verifica('il registro PEC dell\'incarico non mostra la check list di magazzino', r.ok && r.voci.length === 1 && r.voci[0].id === 'pec-1', r.voci);
    r = await chiama('admin@studio.it', { azione: 'registro', limite: 5 });
    verifica('neanche quello generale, anche se le ultime voci sono tutte di magazzino', r.ok && r.voci.length === 1 && r.voci[0].id === 'pec-1', r);

    /* ============ i passi aggiunti dopo il confronto con il modello di revisione ============ */
    r = await salva('marta@studio.it', { cosa: 'passo', n: 14, stato: 'fatto', testo: 'Entrata DDT 982 del 22/12; uscita DDT 700 del 30/12' });
    verifica('il passo 14 tiene gli ultimi DDT per il cut-off', r.ok && passo(r.scheda, 14).testo === 'Entrata DDT 982 del 22/12; uscita DDT 700 del 30/12');
    r = await salva('marta@studio.it', { cosa: 'passo', n: 25, stato: 'fatto' });
    verifica('i passi della fase di chiusura si spuntano', r.ok && passo(r.scheda, 25).stato === 'fatto' && MAG.PASSI.filter(p => p.fase === 'chiusura').length === 7);

    console.log('\nverifica di magazzino: ' + passate + ' verifiche passate' + (fallite ? ', ' + fallite + ' FALLITE' : ''));
    process.exit(fallite ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
