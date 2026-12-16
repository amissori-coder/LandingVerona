/* ============================================================
   PROVE - circolarizzazioni via PEC (Strumenti di revisione)
   ------------------------------------------------------------
       node prove/circolarizzazioni.prove.js

   Niente da installare e niente rete: Firestore, il server di
   posta e la casella PEC sono finti, il codice provato e' quello
   vero (api/circolarizzazioni.js e lib/circ-*.js).

   COSA DIMOSTRANO
     - chi vede che cosa: team, responsabile dell'incarico e della
       qualita' i propri incarichi; amministratore e supervisori
       tutto; nessuno la lettera di un incarico altrui; equity e
       founding partner tutti gli altri in sola visualizzazione, e
       coordinatore e vice coordinatore territoriale quelli delle
       regioni che coordinano;
     - una lettera non parte senza il suo PDF, e un file che non e'
       un PDF non entra;
     - piu' persone che inviano insieme: ogni PEC parte una volta
       sola (due giri in parallelo non raddoppiano niente);
     - le ricevute: accettata, consegnata, non consegnata (con i
       solleciti che si fermano);
     - i solleciti partono alla loro data con il loro testo, e NON
       partono se la risposta e' arrivata prima;
     - a chi appartiene una risposta: per messaggio a cui si
       risponde, per riferimento nell'oggetto, per indirizzo; e
       quando non e' sicuro resta "non associata" finche' non la
       associa l'amministratore;
     - un giro interrotto a meta' non spedisce due volte, e non
       lascia una lettera ferma per sempre;
     - il tetto orario e il rifiuto del server che ferma il giro;
     - il registro degli errori: una riga per problema, UNA email
       per gli errori nuovi, la spunta di chi amministra, e la riga
       che si riapre se il problema si ripresenta;
     - la bozza delle nuove lettere sta sul portale: righe e PDF si
       ritrovano da un altro computer, chi salva da una versione
       superata viene fermato, all'invio la lettera prende il PDF
       dalla bozza, e le bozze ferme da un mese si tolgono;
     - il registro delle operazioni: ogni azione che cambia qualcosa
       lascia una voce con chi l'ha fatta e che cosa e' cambiato,
       un'azione rifiutata non ne lascia, le voci restano anche dopo
       la cancellazione dei dati di un incarico (con il riepilogo
       delle lettere tolte), e ognuno legge solo quello che gli
       spetta;
     - l'orario dei solleciti lo sceglie chi invia: il sollecito parte
       a quell'ora e non prima, senza orario vale le 9:00, e la bozza
       conserva le date di ogni riga;
     - quando il gestore respinge il servizio (indirizzo bloccato) gli
       invii si fermano per un po' invece di ritentare a ogni giro, la
       pausa cresce se il rifiuto si ripete, chi vede tutto puo'
       riprovare a mano e alla fine della pausa tutto riparte da solo;
     - la pagina degli incarichi si apre con poche letture, sempre le
       stesse, anche per chi segue centinaia di incarichi (prima erano
       una per incarico, in fila);
     - la posta gia' nella casella prima dell'attivazione non entra
       fra le "non associate", e la casella non si legge piu' del
       necessario.
   ============================================================ */
'use strict';

const F = require('./circ-finti');
F.orologioFinto('2027-01-11T10:00:00+01:00');
const { dati, db, posta, avvisi, notizie, associare, ricevuta, risposta, avanti, alle, DateVera } = F;
const STUDIO = 'revilawlazio@revilaw.it';        // la casella che riceve gli errori e le PEC da associare
const MIN = 60000, ORA = 60 * MIN, GIORNO = 24 * ORA;

const C = require('../lib/circ-comune');
const DATI = require('../lib/circ-dati');
const GIRO = require('../lib/circ-giro');
const LETTORE = require('../lib/circ-lettore');
const BOZZE = require('../lib/circ-bozze');
const crypto = require('crypto');
const api = require('../api/circolarizzazioni');

// ---------- anagrafica ----------
const persone = [
    { id: 'p1', nome: 'Rossi', nomeProprio: 'Marta', email: 'marta@studio.it', attivo: true },
    { id: 'p2', nome: 'Bianchi', nomeProprio: 'Luca', email: 'luca@studio.it', attivo: true },
    { id: 'p3', nome: 'Verdi', nomeProprio: 'Anna', email: 'anna@studio.it', attivo: true },
    { id: 'p4', nome: 'Neri', nomeProprio: 'Ugo', email: 'ugo@studio.it', attivo: true },
    { id: 'p5', nome: 'Gialli', nomeProprio: 'Sara', email: 'sara@studio.it', attivo: true }
];
const incarichi = [
    { id: 'inc-alfa', cliente: 'ALFA MECCANICA SRL', stato: 'attivo', respIncarico: 'Verdi', qualita: 'Neri', team: 'Rossi, Bianchi' },
    { id: 'inc-beta', cliente: 'BETA TESSILE SPA', stato: 'attivo', respIncarico: 'Verdi', qualita: 'Neri', team: 'Bianchi' },
    { id: 'inc-gamma', cliente: 'GAMMA SRL', stato: 'proposta', respIncarico: 'Verdi', qualita: 'Neri', team: 'Rossi' }
];
dati.set('archivio/incarichi', { json: JSON.stringify(incarichi) });
F.autorizzaIncarichi();     // le PEC partono solo con l'autorizzazione verificata
dati.set('archivio/persone', { json: JSON.stringify(persone) });
['marta', 'luca', 'anna', 'ugo', 'sara'].forEach(n => dati.set('utenti/' + n + '@studio.it', { nome: n, ruolo: 'procuratore', attivo: true }));
dati.set('utenti/a.missori@emvas.tax', { nome: 'Andrea Missori', ruolo: 'admin', attivo: true });
dati.set('utenti/spento@studio.it', { nome: 'x', ruolo: 'procuratore', attivo: false });

// ---------- attrezzi ----------
let passate = 0, fallite = 0;
function verifica(cosa, condizione, dettaglio) {
    if (condizione) { passate++; return; }
    fallite++;
    console.error('  NO  ' + cosa + (dettaglio !== undefined ? '\n        ' + JSON.stringify(dettaglio) : ''));
}
async function chiama(chi, corpo, metodo, intestazioni) {
    let stato = 200, risposta = null;
    const res = { setHeader() { }, status(s) { stato = s; return res; }, json(j) { risposta = j; return res; }, end() { return res; } };
    await api({ method: metodo || 'POST', headers: intestazioni || {}, body: Object.assign({ idToken: chi }, corpo) }, res);
    return Object.assign({ http: stato }, risposta);
}
const PDF = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(700 * 1024, 65)]);     // piu' di un pezzo
async function nuova(chi, incaricoId, campi, file) {
    file = file || PDF;
    const oggi = C.giornoRoma();
    const r = await chiama(chi, Object.assign({
        azione: 'crea', incaricoId: incaricoId, destinatario: 'Banca di Prova S.p.A.', pec: 'banca@pec.it', categoria: 'banca',
        bilancio: '2026-12-31', scadenza: C.aggiungiGiorni(oggi, 10),
        sollecito1: { data: C.aggiungiGiorni(oggi, 11), scadenza: C.aggiungiGiorni(oggi, 18) },
        sollecito2: { data: C.aggiungiGiorni(oggi, 19), scadenza: C.aggiungiGiorni(oggi, 24) },
        allegatoNome: 'Lettera banca.pdf', allegatoDimensione: file.length
    }, campi));
    if (!r.ok) return r;
    let ultimo = null;
    for (let n = 0; n < r.pezzi; n++) {
        ultimo = await chiama(chi, { azione: 'allegato', id: r.id, n: n, dati: file.slice(n * r.pezzoByte, (n + 1) * r.pezzoByte).toString('base64') });
        if (!ultimo.ok) return ultimo;
    }
    return Object.assign({}, r, ultimo);
}
const scheda = async id => (await DATI.leggi(db, id));
const rifDi = m => String(m.messageId).replace(/[<>]/g, '');

(async () => {
    // ---------- 1. regole e testi ----------
    const oggi = C.giornoRoma();
    verifica('oggi a Roma', oggi === '2027-01-11', oggi);
    verifica('le 9 di Roma in inverno', new DateVera(C.istanteRoma('2027-01-22', 9)).toISOString() === '2027-01-22T08:00:00.000Z');
    verifica('le 9 di Roma in estate', new DateVera(C.istanteRoma('2027-07-01', 9)).toISOString() === '2027-07-01T07:00:00.000Z');
    verifica('riferimento letto dall\'oggetto', C.codiceDa('POSTA CERTIFICATA: R: Richiesta - rif. rvl-7k3m9q') === 'RVL-7K3M9Q');
    verifica('nessun riferimento inventato', C.codiceDa('Richiesta di conferma REVILAW 2026') === '');
    const base = { destinatario: 'Banca X', pec: 'x@pec.it', categoria: 'banca', bilancio: '2026-12-31', scadenza: '2027-01-21', allegatoNome: 'a.pdf', allegatoDimensione: 1000 };
    verifica('scadenza gia\' passata rifiutata', C.controllaRichiesta(Object.assign({}, base, { scadenza: '2027-01-11' }), oggi).ok === false);
    verifica('PEC non valida rifiutata', C.controllaRichiesta(Object.assign({}, base, { pec: 'x@pec' }), oggi).ok === false);
    verifica('secondo sollecito senza il primo rifiutato', C.controllaRichiesta(Object.assign({}, base, { sollecito2: { data: '2027-02-01', scadenza: '2027-02-05' } }), oggi).ok === false);
    verifica('secondo sollecito prima del primo rifiutato', C.controllaRichiesta(Object.assign({}, base, { sollecito1: { data: '2027-01-25', scadenza: '2027-01-30' }, sollecito2: { data: '2027-01-24', scadenza: '2027-02-05' } }), oggi).ok === false);
    verifica('PDF troppo grande rifiutato', C.controllaRichiesta(Object.assign({}, base, { allegatoDimensione: 6 * 1024 * 1024 }), oggi).ok === false);
    const d0 = { cliente: 'ALFA MECCANICA SRL', destinatario: 'Banca X', categoria: 'banca', bilancio: '2026-12-31', scadenza: '2027-01-21', codice: 'RVL-ABCDEF', casella: 'c@pec.it', inviatoIl: '2027-01-11', scadenzaPrima: '2027-01-21', sollecito1Il: '2027-01-22' };
    const t1 = C.testoSemplice('primo', d0), t2 = C.testoSemplice('sollecito1', Object.assign({}, d0, { scadenza: '2027-01-29' })), t3 = C.testoSemplice('sollecito2', Object.assign({}, d0, { scadenza: '2027-02-05' }));
    verifica('la richiesta dice entro quando rispondere', t1.indexOf('entro il 21 gennaio 2027') > 0 && t1.indexOf('RVL-ABCDEF') > 0 && t1.indexOf('rapporti bancari') > 0);
    verifica('il primo sollecito ha il suo testo e la sua data', t2.indexOf('11 gennaio 2027') > 0 && t2.indexOf('entro il 29 gennaio 2027') > 0 && t2.indexOf('potrebbe esserVi sfuggita') > 0);
    verifica('il secondo sollecito cita il primo ed e\' piu\' fermo', t3.indexOf('sollecito del 22 gennaio 2027') > 0 && t3.indexOf('entro e non oltre il 5 febbraio 2027') > 0 && t3.indexOf('procedure alternative') > 0);
    verifica('oggetti distinti per passo', C.oggetto('primo', d0).indexOf('SOLLECITO') < 0 && /^SOLLECITO - /.test(C.oggetto('sollecito1', d0)) && /^SECONDO SOLLECITO - /.test(C.oggetto('sollecito2', d0)));
    verifica('HTML senza immagini e con i dati', C.html('primo', d0).indexOf('<img') < 0 && C.html('primo', d0).indexOf('ALFA MECCANICA SRL') > 0);

    // ---------- 2. chi vede che cosa ----------
    let st = await chiama('marta@studio.it', { azione: 'stato' });
    verifica('team: vede il suo incarico e non gli altri', st.ok && st.incarichi.length === 1 && st.incarichi[0].id === 'inc-alfa' && st.incarichi[0].ruoli.join() === 'team', st.incarichi);
    st = await chiama('luca@studio.it', { azione: 'stato' });
    verifica('team su due incarichi', st.incarichi.map(i => i.id).join() === 'inc-alfa,inc-beta');
    st = await chiama('anna@studio.it', { azione: 'stato' });
    verifica('responsabile dell\'incarico', st.incarichi.length === 2 && st.incarichi[0].ruoli.join() === 'responsabile');
    st = await chiama('ugo@studio.it', { azione: 'stato' });
    verifica('responsabile della qualita\'', st.incarichi.length === 2 && st.incarichi[0].ruoli.join() === 'qualita');
    st = await chiama('sara@studio.it', { azione: 'stato' });
    verifica('chi non e\' su nessun incarico non vede niente', st.ok && st.incarichi.length === 0 && st.profilo.vedeTutto === false);
    st = await chiama('a.missori@emvas.tax', { azione: 'stato' });
    verifica('amministratore: tutti gli incarichi partiti', st.profilo.admin && st.incarichi.length === 2 && st.nonAssociate === 0, st.incarichi);
    verifica('utenza spenta rifiutata', (await chiama('spento@studio.it', { azione: 'stato' })).http === 403);
    verifica('gettone non valido rifiutato', (await chiama('scaduto', { azione: 'stato' })).http === 401);
    verifica('incarico altrui: niente elenco', (await chiama('marta@studio.it', { azione: 'elenco', incaricoId: 'inc-beta' })).http === 403);
    verifica('incarico altrui: niente lettere', (await chiama('marta@studio.it', { azione: 'crea', incaricoId: 'inc-beta' })).http === 403);

    // ---------- 3. una lettera e il suo PDF ----------
    const nonPdf = await nuova('marta@studio.it', 'inc-alfa', { pec: 'word@pec.it' }, Buffer.concat([Buffer.from('PK docx'), Buffer.alloc(2000, 66)]));
    verifica('un file che non e\' un PDF non entra', nonPdf.ok === false && /non è un PDF/.test(nonPdf.msg), nonPdf);
    const a1 = await nuova('marta@studio.it', 'inc-alfa');
    verifica('lettera creata e in coda', a1.ok && a1.completo && /^RVL-/.test(a1.codice), a1);
    let s = await scheda(a1.id);
    verifica('la scheda e\' in coda con i due solleciti programmati', s.stato === 'coda' && s.passi.sollecito1.stato === 'programmato' && s.passi.sollecito2.stato === 'programmato' && s.prossimo <= Date.now());
    const doppia = await nuova('luca@studio.it', 'inc-alfa');
    verifica('stessa PEC sullo stesso incarico: avviso di doppione', doppia.ok === false && doppia.doppione === true && doppia.http === 400, doppia);
    const a2 = await nuova('luca@studio.it', 'inc-alfa', { destinatario: 'Studio Legale Bruni', pec: 'bruni@pec.it', categoria: 'legale' });
    const b1 = await nuova('luca@studio.it', 'inc-beta', {});      // stessa banca, altra societa'
    const a3 = await nuova('marta@studio.it', 'inc-alfa', { destinatario: 'Fornitore Zeta', pec: 'zeta@pec.it', categoria: 'fornitore', sollecito1: null, sollecito2: null });
    verifica('altre tre lettere in coda', a2.ok && b1.ok && a3.ok);
    verifica('un collega non carica l\'allegato di un altro', (await chiama('luca@studio.it', { azione: 'allegato', id: a1.id, n: 0, dati: 'AAAA' })).http === 409);

    // ---------- 4. piu' persone inviano insieme ----------
    // nella casella c'e' gia' posta di prima dell'attivazione: non deve finire fra le "non associate"
    risposta({ da: 'vecchio.cliente@pec.it', oggetto: 'Risposta a una lettera mandata a mano mesi fa' });
    const giri = await Promise.all([chiama('marta@studio.it', { azione: 'avvia' }), chiama('luca@studio.it', { azione: 'avvia' }), GIRO.giro(db, { da: 'cron' })]);
    verifica('tre giri insieme: quattro PEC, nessuna doppia', posta.length === 4 && new Set(posta.map(m => m.to)).size === 3 && new Set(posta.map(m => m.messageId)).size === 4, posta.map(m => m.to));
    verifica('prima di spedire la prima PEC si e\' fissato il punto di partenza della casella', dati.get('meta/circLettore').uidValidity === '777' && dati.get('meta/circLettore').ultimoUid === 1);
    verifica('uno solo ha spedito, gli altri hanno trovato occupato', giri.filter(g => g.esito === 'occupato').length === 2, giri.map(g => g.esito));
    const m1 = posta.find(m => m.to === 'banca@pec.it' && m.subject.indexOf('ALFA') > 0);
    verifica('la PEC porta mittente, riferimento, PDF e data', m1.from.indexOf('circolarizzazionirevilaw@pec.it') > 0 && m1.subject.indexOf(a1.codice) > 0
        && m1.attachments[0].filename === 'Lettera banca.pdf' && m1.attachments[0].content.equals(PDF) && m1.text.indexOf('entro il 21 gennaio 2027') > 0, m1.subject);
    s = await scheda(a1.id);
    verifica('scheda inviata, prossimo = primo sollecito alle 9', s.stato === 'inviata' && s.passi.primo.stato === 'inviato' && s.prossimo === C.istanteRoma('2027-01-22', 9));
    await GIRO.giro(db, { da: 'cron' });
    verifica('un altro giro non rispedisce niente', posta.length === 4);

    // ---------- 5. le ricevute ----------
    const rA1 = rifDi(m1), mA2 = posta.find(m => m.to === 'bruni@pec.it'), mB1 = posta.find(m => m.to === 'banca@pec.it' && m.subject.indexOf('BETA') > 0), mA3 = posta.find(m => m.to === 'zeta@pec.it');
    ricevuta('accettazione', rA1, { identificativo: 'opec210312.20270111100005.00001.pec@pec.aruba.it' });
    ricevuta('avvenuta-consegna', rA1, { consegna: 'banca@pec.it' });
    ricevuta('accettazione', rifDi(mA2));
    ricevuta('errore-consegna', rifDi(mA2), { errore: 'no-dest', erroreEsteso: '5.1.1 - indirizzo non valido' });
    ricevuta('accettazione', rifDi(mB1), { identificativo: 'opec-beta@pec.aruba.it' });
    ricevuta('avvenuta-consegna', rifDi(mB1), { consegna: 'banca@pec.it' });
    ricevuta('avvenuta-consegna', 'messaggio-di-qualcun-altro@pec.it', { consegna: 'boh@pec.it' });
    const let1 = await chiama('marta@studio.it', { azione: 'controlla' });
    verifica('casella letta', let1.ok && let1.letto && let1.ricevute === 6, let1);
    s = await scheda(a1.id);
    verifica('accettata e consegnata', s.stato === 'consegnata' && s.passi.primo.accettata && s.passi.primo.consegnata && s.messaggi.length === 2);
    s = await scheda(a2.id);
    verifica('non consegnata: errore e solleciti fermi', s.stato === 'errore' && s.passi.sollecito1.stato === 'bloccato' && s.passi.sollecito1.per === 'recapito' && s.prossimo === null, s.passi);
    await LETTORE.giro(db, {});
    verifica('rileggere la casella non cambia niente', (await scheda(a1.id)).messaggi.length === 2);
    const el = await chiama('ugo@studio.it', { azione: 'elenco', incaricoId: 'inc-alfa' });
    verifica('conteggi dell\'incarico', el.ok && el.conteggi.totale === 3 && el.conteggi.consegnate === 1 && el.conteggi.errori === 1 && el.conteggi.inviate === 3 && el.conteggi.sollecito1.programmati === 1, el.conteggi);
    const eml = await chiama('marta@studio.it', { azione: 'scarica', id: a1.id, chiave: s.messaggi.length ? (await scheda(a1.id)).messaggi[0].chiave : '' });
    verifica('la ricevuta si scarica come .eml', eml.ok && eml.fine && Buffer.from(eml.dati, 'base64').toString().indexOf('X-Ricevuta: accettazione') >= 0);
    verifica('la ricevuta di un altro incarico no', (await chiama('marta@studio.it', { azione: 'scarica', id: b1.id, chiave: 'x' })).http === 403);

    // ---------- 6. correggere l'indirizzo e reinviare ----------
    const rein = await chiama('luca@studio.it', { azione: 'reinvia', id: a2.id, pec: 'studiobruni@pec.it' });
    verifica('reinvio accettato', rein.ok && rein.scheda.stato === 'coda' && rein.scheda.pec === 'studiobruni@pec.it' && rein.scheda.passi.sollecito1.stato === 'programmato', rein);
    await GIRO.giro(db, {});
    verifica('la lettera corretta e\' ripartita', posta.length === 5 && posta[4].to === 'studiobruni@pec.it');
    ricevuta('accettazione', rifDi(posta[4]));
    ricevuta('avvenuta-consegna', rifDi(posta[4]), { consegna: 'studiobruni@pec.it' });
    await LETTORE.giro(db, {});
    verifica('ora e\' consegnata, con la storia del primo tentativo', (await scheda(a2.id)).stato === 'consegnata' && (await scheda(a2.id)).storico.length === 1);
    verifica('non si reinvia una lettera consegnata', (await chiama('luca@studio.it', { azione: 'reinvia', id: a1.id, pec: 'x@pec.it' })).http === 409);

    // ---------- 7. le risposte ----------
    // a) BETA risponde al nostro messaggio (identificativo del gestore): niente dubbi anche se la banca e' la stessa di ALFA
    alle('2027-01-15T11:00:00+01:00');
    const rispBeta = risposta({ da: 'banca@pec.it', oggetto: 'R: conferma saldi', inRisposta: 'opec-beta@pec.aruba.it', pdfByte: 5000 });
    // b) un fornitore risponde da un altro indirizzo, ma lascia il riferimento nell'oggetto
    const rispZeta = risposta({ da: 'amministrazione.zeta@legalmail.it', oggetto: 'Re: Richiesta di conferma esterna - rif. ' + a3.codice.toLowerCase() });
    // c) la banca scrive un messaggio nuovo, senza riferimenti: ha due lettere, ma una e' gia' risposta? no: resta ambigua
    const rispAmbigua = risposta({ da: 'banca@pec.it', oggetto: 'Invio documentazione richiesta' });
    // d) un "sono in ferie" non e' una risposta
    risposta({ da: 'studiobruni@pec.it', oggetto: 'Risposta automatica: assente fino al 20', automatica: true, inRisposta: rifDi(posta[4]) });
    const let2 = await LETTORE.giro(db, {});
    verifica('quattro messaggi: tre abbinati, uno no', let2.risposte === 3 && let2.nonAssociate === 1, let2);
    s = await scheda(b1.id);
    verifica('risposta per messaggio: sulla lettera di BETA, solleciti fermi', s.stato === 'risposta' && s.risposta.modo === 'pec' && s.risposte[0].via === 'risposta' && s.passi.sollecito1.stato === 'bloccato' && s.passi.sollecito2.stato === 'bloccato' && s.prossimo === null, s.passi.sollecito1);
    verifica('la lettera di ALFA alla stessa banca NON e\' toccata', (await scheda(a1.id)).risposta === null && (await scheda(a1.id)).passi.sollecito1.stato === 'programmato');
    s = await scheda(a3.id);
    verifica('risposta per riferimento nell\'oggetto, da un altro indirizzo', s.stato === 'risposta' && s.risposte[0].via === 'riferimento' && s.risposte[0].da === 'amministrazione.zeta@legalmail.it');
    s = await scheda(a2.id);
    verifica('la risposta automatica si elenca ma non ferma i solleciti', s.risposta === null && s.risposte.length === 1 && s.risposte[0].automatica && s.passi.sollecito1.stato === 'programmato');
    verifica('il team non vede le non associate', (await chiama('marta@studio.it', { azione: 'non-associate' })).http === 403);
    let na = await chiama('a.missori@emvas.tax', { azione: 'non-associate' });
    verifica('l\'amministratore vede la non associata, con la lettera candidata', na.ok && na.messaggi.length === 1 && na.messaggi[0].da === 'banca@pec.it' && na.messaggi[0].candidati.length === 2, na.messaggi);
    const testoNa = await chiama('a.missori@emvas.tax', { azione: 'leggi', chiave: na.messaggi[0].chiave });
    verifica('la legge prima di associarla', testoNa.ok && testoNa.testo === 'Confermiamo il saldo indicato.', testoNa);
    const ass = await chiama('a.missori@emvas.tax', { azione: 'associa', chiave: na.messaggi[0].chiave, id: a1.id });
    verifica('associata a mano', ass.ok && ass.incaricoId === 'inc-alfa', ass);
    s = await scheda(a1.id);
    verifica('la lettera di ALFA ora ha la risposta e i solleciti fermi', s.stato === 'risposta' && s.risposte[0].via === 'manuale' && s.risposte[0].associataDa && s.passi.sollecito1.stato === 'bloccato');
    verifica('non si associa due volte', (await chiama('a.missori@emvas.tax', { azione: 'associa', chiave: na.messaggi[0].chiave, id: b1.id })).http === 409);
    verifica('nessuna non associata rimasta', (await chiama('a.missori@emvas.tax', { azione: 'non-associate' })).messaggi.length === 0);
    // il testo e il PDF della risposta, a tratti
    const testo = await chiama('luca@studio.it', { azione: 'leggi', id: b1.id, chiave: (await scheda(b1.id)).risposte[0].chiave });
    verifica('il testo della risposta si legge dalla casella', testo.ok && testo.testo === 'Confermiamo il saldo indicato.');
    const rb = (await scheda(b1.id)).risposte[0];
    const pezzo = await chiama('luca@studio.it', { azione: 'scarica', id: b1.id, chiave: rb.chiave, parte: rb.allegati[0].parte });
    const ricomposto = Buffer.from(Buffer.from(pezzo.dati, 'base64').toString('latin1').replace(/[^A-Za-z0-9+/=]/g, ''), 'base64');
    verifica('il PDF della risposta si scarica e torna identico', pezzo.ok && pezzo.fine && pezzo.codifica === 'base64' && ricomposto.equals(rispBeta.pdf), { fine: pezzo.fine, cod: pezzo.codifica });
    verifica('un allegato che non e\' di quella risposta no', (await chiama('luca@studio.it', { azione: 'scarica', id: b1.id, chiave: rb.chiave, parte: '9.9' })).http === 404);
    void rispZeta; void rispAmbigua;

    // ---------- 8. i solleciti ----------
    // resta senza risposta solo a2 (Studio Bruni): sollecito1 il 22/1 alle 9, sollecito2 il 30/1
    alle('2027-01-22T08:30:00+01:00');
    await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    verifica('prima delle 9 non parte niente', posta.length === 5);
    alle('2027-01-22T09:03:00+01:00');
    const cron = await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    verifica('alle 9 parte il primo sollecito, uno solo', cron.ok && posta.length === 6 && /^SOLLECITO - /.test(posta[5].subject) && posta[5].to === 'studiobruni@pec.it', posta.slice(5).map(m => m.subject));
    verifica('il sollecito cita la prima PEC e la nuova scadenza', posta[5].text.indexOf('in data 11 gennaio 2027') > 0 && posta[5].text.indexOf('entro il 29 gennaio 2027') > 0 && posta[5].attachments[0].content.equals(PDF));
    const subito = await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    verifica('niente da spedire e casella appena letta: non ci si rientra', subito.lettore.esito === 'letta da poco' && posta.length === 6, subito.lettore);
    verifica('il giro senza segreto non parte', (await chiama('x', {}, 'GET', { authorization: 'Bearer undefined' })).http === 401);
    // la risposta arriva dopo il primo sollecito: il secondo non deve partire
    alle('2027-01-26T10:00:00+01:00');
    risposta({ da: 'studiobruni@pec.it', oggetto: 'Riscontro', ordinaria: true });       // posta ordinaria, indirizzo univoco
    alle('2027-01-30T09:05:00+01:00');
    await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    s = await scheda(a2.id);
    verifica('risposta arrivata: il secondo sollecito e\' bloccato e non parte', posta.length === 6 && s.passi.sollecito2.stato === 'bloccato' && s.risposta.modo === 'email' && s.passi.sollecito1.stato === 'inviato', s.passi.sollecito2);

    // ---------- 9. risposta a mano, date dei solleciti, annullamenti ----------
    alle('2027-02-01T10:00:00+01:00');
    const c1 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Cliente Uno', pec: 'uno@pec.it', categoria: 'cliente', saldo: '12.345,67', nota: 'cod. 1001' });
    verifica('saldo scritto all\'italiana e nota: sulla scheda, per il report', (await scheda(c1.id)).saldo === 12345.67 && (await scheda(c1.id)).nota === 'cod. 1001');
    verifica('un saldo che non e\' un numero viene rifiutato', (await chiama('anna@studio.it', { azione: 'crea', incaricoId: 'inc-beta', destinatario: 'X Srl', pec: 'x@pec.it', categoria: 'cliente', bilancio: '2026-12-31', scadenza: C.aggiungiGiorni(C.giornoRoma(), 5), saldo: 'circa mille', allegatoNome: 'x.pdf', allegatoDimensione: 5000 })).http === 400);
    const c2 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Cliente Due', pec: 'due@pec.it', categoria: 'cliente' });
    verifica('annullare una lettera ancora in coda', (await chiama('anna@studio.it', { azione: 'annulla', id: c2.id })).cosa === 'lettera');
    await GIRO.giro(db, {});
    verifica('la lettera annullata non parte', posta.length === 7 && posta[6].to === 'uno@pec.it');
    const mod = await chiama('luca@studio.it', { azione: 'solleciti', id: c1.id, sollecito1: { data: '2027-02-20', scadenza: '2027-02-27' }, sollecito2: null });
    verifica('date dei solleciti cambiate', mod.ok && mod.scheda.passi.sollecito1.data === '2027-02-20' && mod.scheda.passi.sollecito2.stato === 'non-previsto' && (await scheda(c1.id)).prossimo === C.istanteRoma('2027-02-20', 9), mod);
    verifica('data di sollecito nel passato rifiutata', (await chiama('luca@studio.it', { azione: 'solleciti', id: c1.id, sollecito1: { data: '2027-02-01', scadenza: '2027-02-08' } })).http === 400);
    const man = await chiama('luca@studio.it', { azione: 'risposta-manuale', id: c1.id, nota: 'consegnata a mano al team' });
    verifica('risposta segnata a mano: sollecito fermo', man.ok && man.scheda.risposta.modo === 'manuale' && man.scheda.passi.sollecito1.stato === 'bloccato');
    const tolta = await chiama('luca@studio.it', { azione: 'risposta-manuale', id: c1.id, togli: true });
    verifica('tolta: il sollecito torna in programma', tolta.ok && tolta.scheda.risposta === null && tolta.scheda.passi.sollecito1.stato === 'programmato');
    const stB = await chiama('anna@studio.it', { azione: 'stato' });
    const pa = stB.incarichi.find(i => i.id === 'inc-beta').perAmbito;
    verifica('le tipologie dicono a quale area appartengono', stB.categorie.find(x => x.id === 'cliente').ambito === 'clientiFornitori' && stB.categorie.find(x => x.id === 'cliente').saldo === true && stB.categorie.find(x => x.id === 'banca').ambito === 'obbligatorie' && stB.ambiti.length === 2);
    verifica('conteggi divisi per area: la banca fra le obbligatorie, il cliente fra clienti e fornitori', pa.obbligatorie.totale === 1 && pa.clientiFornitori.totale === 1 && pa.clientiFornitori.annullate === 1, pa);
    const elB = await chiama('anna@studio.it', { azione: 'elenco', incaricoId: 'inc-beta' });
    verifica('l\'elenco porta area, saldo e nota di ogni lettera', elB.schede.find(x => x.id === c1.id).ambito === 'clientiFornitori' && elB.schede.find(x => x.id === c1.id).saldo === 12345.67 && elB.schede.find(x => x.id === b1.id).ambito === 'obbligatorie' && elB.perAmbito.obbligatorie.risposte === 1);
    verifica('annullare i solleciti di una lettera partita', (await chiama('anna@studio.it', { azione: 'annulla', id: c1.id })).cosa === 'solleciti' && (await scheda(c1.id)).prossimo === null);

    // ---------- 10. un giro interrotto a meta' ----------
    alle('2027-02-03T10:00:00+01:00');
    const d1 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Cliente Tre', pec: 'tre@pec.it', categoria: 'cliente', sollecito1: null, sollecito2: null });
    const preso = await DATI.prendi(db, d1.id, Date.now(), 0);       // il giro la prende... e la funzione muore qui
    verifica('presa in carico', preso.passo === 'primo' && (await scheda(d1.id)).passi.primo.stato === 'invio');
    await GIRO.giro(db, {});
    verifica('finche\' e\' "in invio" nessun altro la spedisce', posta.length === 7);
    avanti(25 * MIN);
    await GIRO.giro(db, {});
    verifica('senza una lettura recente della casella non si rischia il doppione', posta.length === 7 && (await scheda(d1.id)).passi.primo.stato === 'invio');
    // caso A: la PEC era partita davvero -> arriva l'accettazione
    ricevuta('accettazione', preso.riferimento);
    await LETTORE.giro(db, {});
    verifica('l\'accettazione dice che era partita: inviata, senza rispedire', (await scheda(d1.id)).passi.primo.stato === 'inviato' && posta.length === 7);
    // caso B: non era partita -> la casella letta dopo non ha niente, quindi si rispedisce
    const d2 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Cliente Quattro', pec: 'quattro@pec.it', categoria: 'cliente', sollecito1: null, sollecito2: null });
    await DATI.prendi(db, d2.id, Date.now(), 0);
    avanti(25 * MIN);
    await LETTORE.giro(db, {});
    await GIRO.giro(db, {});
    verifica('nessuna accettazione dopo venti minuti e casella letta: riparte', posta.length === 8 && posta[7].to === 'quattro@pec.it' && (await scheda(d2.id)).passi.primo.stato === 'inviato' && (await scheda(d2.id)).passi.primo.tentativi === 2);

    // ---------- 11. il server rifiuta, e il tetto orario ----------
    alle('2027-02-04T10:00:00+01:00');
    const e1 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Cliente Cinque', pec: 'cinque@pec.it', categoria: 'cliente', sollecito1: null, sollecito2: null });
    const e2 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Cliente Sei', pec: 'sei@pec.it', categoria: 'cliente', sollecito1: null, sollecito2: null });
    F.stato.rifiuta = () => Object.assign(new Error('421 4.7.0 Too many messages, try later'), { responseCode: 421 });
    const fermo = await GIRO.giro(db, {});
    verifica('rifiuto che riguarda noi: il giro si ferma e la lettera torna in coda', fermo.esito === 'fermato' && posta.length === 8 && (await scheda(e1.id)).passi.primo.stato === 'coda' && (await scheda(e2.id)).passi.primo.stato === 'coda', fermo);
    F.stato.rifiuta = m => m.to === 'cinque@pec.it' ? Object.assign(new Error('550 5.1.1 mailbox unavailable'), { responseCode: 550 }) : null;
    avanti(20 * MIN);
    await GIRO.giro(db, {});
    verifica('rifiuto del solo destinatario: errore su quella, le altre partono', (await scheda(e1.id)).stato === 'errore' && (await scheda(e2.id)).passi.primo.stato === 'inviato' && posta.length === 9);
    F.stato.rifiuta = null;
    process.env.CIRC_MAX_ORA = '10';      // nell'ora ne e' gia' partita una
    for (let i = 0; i < 12; i++) await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Fornitore ' + i, pec: 'f' + i + '@pec.it', categoria: 'fornitore', sollecito1: null, sollecito2: null });
    const tetto1 = await GIRO.giro(db, {});
    verifica('tetto orario: ne partono nove e le altre aspettano', tetto1.inviate === 9 && tetto1.restanti === true && posta.length === 18, tetto1);
    verifica('raggiunto il tetto non parte piu\' niente', (await GIRO.giro(db, {})).esito === 'tetto' && posta.length === 18);
    avanti(ORA);
    await GIRO.giro(db, {});
    verifica('nell\'ora dopo partono le rimanenti', posta.length === 21);
    delete process.env.CIRC_MAX_ORA;

    // ---------- 11 bis. il registro degli errori, l'email, la spunta ----------
    const cronGiro = () => chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    verifica('il team non vede il registro degli errori', (await chiama('marta@studio.it', { azione: 'errori' })).http === 403);
    let reg = await chiama('a.missori@emvas.tax', { azione: 'errori' });
    const tipi = reg.aperti.map(x => x.tipo).sort().join();
    verifica('nel registro: la PEC non consegnata, quella non partita e il server che ha sospeso', reg.ok && reg.aperti.length === 3 && tipi === 'invio,recapito,server', reg.aperti.map(x => x.tipo + ':' + x.titolo));
    const eRec = reg.aperti.find(x => x.tipo === 'recapito');
    verifica('l\'errore di recapito dice quale lettera', eRec.titolo === 'PEC non consegnata' && eRec.cliente === 'ALFA MECCANICA SRL' && eRec.destinatario === 'Studio Legale Bruni' && eRec.pec === 'bruni@pec.it' && /^RVL-/.test(eRec.codice) && eRec.incaricoId === 'inc-alfa' && /indirizzo non valido/.test(eRec.dettaglio), eRec);
    verifica('la prima email e\' partita col primo giro dopo l\'errore, alla casella dello studio (non al titolare)', avvisi.length === 1 && avvisi[0].to === STUDIO && /PEC non consegnata/.test(avvisi[0].subject) && avvisi[0].html.indexOf('Studio Legale Bruni') > 0 && avvisi[0].from.indexOf('noreply@nextgenerationbusiness.it') > 0, avvisi.map(m => m.subject));
    verifica('la stessa lettera reinviata e non consegnata di nuovo non fa una seconda riga', reg.aperti.filter(x => x.tipo === 'recapito').length === 1);
    let giroAvv = await cronGiro();
    verifica('i due errori nuovi arrivano in UNA sola email', giroAvv.avvisi.avvisati === 2 && avvisi.length === 2 && /2 errori da controllare/.test(avvisi[1].subject) && avvisi[1].text.indexOf('Cliente Cinque') > 0 && avvisi[1].text.indexOf('sospeso gli invii') > 0, avvisi.slice(1).map(m => m.subject));
    await cronGiro();
    verifica('per un errore gia\' avvisato non arriva un\'altra email', avvisi.length === 2);
    const eServer = reg.aperti.find(x => x.tipo === 'server');
    verifica('solo chi vede tutto spunta', (await chiama('luca@studio.it', { azione: 'errore-risolvi', id: eServer.id })).http === 403);
    const spunta = await chiama('a.missori@emvas.tax', { azione: 'errore-risolvi', id: eServer.id, nota: 'tetto orario: ripartite da sole' });
    reg = await chiama('a.missori@emvas.tax', { azione: 'errori' });
    verifica('errore spuntato: passa fra i risolti, con chi e quando', spunta.risolti === 1 && reg.aperti.length === 2 && reg.risolti.length === 1 && /Andrea Missori/.test(reg.risolti[0].risolto.da) && reg.risolti[0].risolto.nota === 'tetto orario: ripartite da sole');
    verifica('nel conteggio di chi entra ci sono solo gli aperti', (await chiama('a.missori@emvas.tax', { azione: 'stato' })).errori === 2);
    // lo stesso problema si ripresenta dopo la spunta: la riga si riapre e l'avviso riparte
    const g1 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Cliente Sette', pec: 'sette@pec.it', categoria: 'cliente', sollecito1: null, sollecito2: null });
    F.stato.rifiuta = () => Object.assign(new Error('421 4.7.0 Too many messages, try later'), { responseCode: 421 });
    await GIRO.giro(db, {});
    F.stato.rifiuta = null;
    reg = await chiama('a.missori@emvas.tax', { azione: 'errori' });
    const riaperto = reg.aperti.find(x => x.tipo === 'server');
    verifica('si ripresenta dopo la spunta: riaperto, due volte, da avvisare di nuovo', reg.aperti.length === 3 && reg.risolti.length === 0 && riaperto.volte === 2 && riaperto.riaperto > 0 && riaperto.avvisato === 0, riaperto);
    F.stato.rifiutaAvvisi = true;
    giroAvv = await cronGiro();
    verifica('se l\'email non parte l\'errore resta da avvisare', avvisi.length === 2 && giroAvv.avvisi.ok === false);
    F.stato.rifiutaAvvisi = false;
    avanti(20 * MIN);
    await cronGiro();
    verifica('e parte al giro dopo (intanto la lettera in coda e\' ripartita)', avvisi.length === 3 && /sospeso gli invii/.test(avvisi[2].subject) && (await scheda(g1.id)).passi.primo.stato === 'inviato');
    const riap = await chiama('a.missori@emvas.tax', { azione: 'errore-riapri', id: eServer.id });
    verifica('riaprire una riga aperta non fa danni', riap.ok === true);
    // la casella rifiuta la password
    F.stato.rompiImap = () => Object.assign(new Error('Invalid credentials (Failure)'), { authenticationFailed: true });
    const guasto = await LETTORE.giro(db, { forza: true });
    F.stato.rompiImap = null;
    reg = await chiama('a.missori@emvas.tax', { azione: 'errori' });
    verifica('password della casella rifiutata: nel registro', guasto.ok === false && reg.aperti.some(x => x.tipo === 'casella' && /rifiuta la password/.test(x.titolo)), reg.aperti.map(x => x.titolo));
    await LETTORE.giro(db, { forza: true });      // la casella torna a leggersi
    // un errore che non doveva succedere
    const vera = DATI.schedeIncarico;
    DATI.schedeIncarico = async () => { throw new Error('indice mancante'); };
    const rotto = await chiama('anna@studio.it', { azione: 'elenco', incaricoId: 'inc-beta' });
    DATI.schedeIncarico = vera;
    reg = await chiama('a.missori@emvas.tax', { azione: 'errori' });
    verifica('un errore imprevisto del servizio finisce nel registro', rotto.http === 500 && reg.aperti.some(x => x.tipo === 'servizio' && /elenco/.test(x.dettaglio) && /indice mancante/.test(x.dettaglio)));
    const tutti = await chiama('a.missori@emvas.tax', { azione: 'errore-risolvi', ids: reg.aperti.map(x => x.id) });
    verifica('si spuntano anche tutti insieme', tutti.risolti === reg.aperti.length && (await chiama('a.missori@emvas.tax', { azione: 'errori' })).aperti.length === 0);
    await cronGiro();
    let nAvvisi = avvisi.length;

    // ---------- 11 ter. chi ha preparato la lettera viene avvisato ----------
    // finora: i giri programmati del 22 e del 30 gennaio hanno gia' spedito le notizie accumulate
    const perChi = a => notizie.filter(m => m.to === a);
    const nLuca = perChi('luca@studio.it'), nMarta = perChi('marta@studio.it');
    verifica('a Luca, che aveva preparato le lettere: PEC non consegnata e risposte, in una email a giro',
        nLuca.length === 2 && /7 novità/.test(nLuca[0].subject) && nLuca[0].text.indexOf('PEC NON ARRIVATE') > 0 && nLuca[0].text.indexOf('Studio Legale Bruni') > 0 && nLuca[0].text.indexOf('non è stata consegnata') > 0
        && nLuca[0].text.indexOf('RISPOSTE ARRIVATE') > 0 && nLuca[0].text.indexOf('Banca di Prova S.p.A. (BETA TESSILE SPA') > 0, nLuca.map(m => m.subject + ' | ' + m.text.slice(0, 400)));
    verifica('la risposta automatica ("sono assente") non genera un avviso', nLuca[0].text.indexOf('assente') < 0 && nLuca[0].text.split('PEC NON ARRIVATE')[0].indexOf('Studio Legale Bruni') < 0, nLuca[0].text);
    // le ricevute: tutte, buone e cattive, a chi ha preparato la lettera, con il file allegato
    const fileLuca = nLuca[0].attachments || [];
    verifica('a Luca anche TUTTE le ricevute delle sue PEC: tre accettazioni e due consegne', nLuca[0].text.indexOf('RICEVUTE') > 0 && (nLuca[0].text.match(/Ricevuta di accettazione, /g) || []).length === 3 && (nLuca[0].text.match(/Ricevuta di consegna, /g) || []).length === 2 && nLuca[0].html.indexOf('5 ricevute') > 0, nLuca[0].text);
    verifica('ogni ricevuta e\' allegata come file .eml, con un nome che dice che cos\'e\' e di quale lettera', fileLuca.length === 6 && fileLuca.every(f => /\.eml$/.test(f.filename) && Buffer.isBuffer(f.content) && f.content.length > 50)
        && fileLuca.filter(f => /^Ricevuta di accettazione - RVL-[A-Z0-9]{6} - /.test(f.filename)).length === 3 && fileLuca.filter(f => /^Ricevuta di consegna - RVL-/.test(f.filename)).length === 2, fileLuca.map(f => f.filename));
    verifica('anche la ricevuta cattiva e\' allegata: l\'avviso di mancata consegna, accanto alla PEC non arrivata', fileLuca.filter(f => /^Avviso di mancata consegna - RVL-[A-Z0-9]{6} - Studio Legale Bruni\.eml$/.test(f.filename)).length === 1
        && /non è stata consegnata - 5\.1\.1 - indirizzo non valido \[In allegato: Avviso di mancata consegna/.test(nLuca[0].text), nLuca[0].text);
    verifica('il file allegato e\' il messaggio cosi\' com\'e\' nella casella PEC, byte per byte', fileLuca.every(f => F.casella.some(m => m.sorgente.equals(f.content))) && /X-Ricevuta: accettazione/.test(fileLuca.find(f => /accettazione/.test(f.filename)).content.toString()));
    verifica('l\'email dice che le ricevute sono allegate e vanno salvate nelle carte', /allegate a questa email/.test(nLuca[0].text) && /Salvale nelle carte di lavoro/.test(nLuca[0].html));
    verifica('la risposta arrivata dopo arriva con il giro successivo, da sola', /risposta di Studio Legale Bruni \(ALFA MECCANICA SRL\)/.test(nLuca[1].subject) && nLuca[1].html.indexOf('(posta ordinaria)') > 0 && nLuca[1].text.indexOf('PEC NON ARRIVATE') < 0, nLuca[1].subject);
    verifica('a Marta le sue: la risposta del fornitore e quella associata a mano dall\'amministratore',
        nMarta.length === 1 && /4 novità/.test(nMarta[0].subject) && (nMarta[0].attachments || []).length === 2 && nMarta[0].text.indexOf('Fornitore Zeta') > 0 && nMarta[0].text.indexOf('Banca di Prova S.p.A. (ALFA MECCANICA SRL') > 0 && nMarta[0].html.indexOf('Risposta firmata.pdf') > 0, nMarta.map(m => m.subject));
    verifica('ognuno riceve solo le notizie delle lettere che ha preparato', nMarta[0].text.indexOf('BETA TESSILE') < 0 && nLuca[0].text.indexOf('Fornitore Zeta') < 0 && notizie.every(m => m.to.indexOf(',') < 0));
    verifica('le email partono dalla posta ordinaria dello studio, con il collegamento all\'area', nLuca[0].from.indexOf('noreply@nextgenerationbusiness.it') > 0 && nLuca[0].html.indexOf('https://nextgenerationbusiness.it/area-riservata/') > 0);
    const nAnna = perChi('anna@studio.it');
    verifica('la lettera non partita (indirizzo rifiutato) avvisa chi l\'aveva preparata', nAnna.length === 1 && /- Cliente Cinque \(BETA TESSILE SPA, RVL-[A-Z0-9]{6}, [^)]*\): La PEC non è partita/.test(nAnna[0].text) && nAnna[0].text.indexOf('Correggi la PEC e reinvia') > 0, nAnna.map(m => m.subject + ' | ' + m.text));
    verifica('la coda degli avvisi e\' vuota: niente arriva due volte', ![...dati.keys()].some(k => /^circAvvisi\//.test(k)) && (await cronGiro()).avvisiUtenti.inviate === 0);
    // chi amministra, quando e' lui a inviare, riceve le sue ricevute come tutti (gli errori ora vanno alla casella dello studio)
    dati.set('archivio/persone', { json: JSON.stringify(persone.concat([{ id: 'p0', nome: 'Missori', nomeProprio: 'Andrea', email: 'a.missori@emvas.tax', attivo: true }])) });
    const h1 = await nuova('a.missori@emvas.tax', 'inc-beta', { destinatario: 'Cliente Otto', pec: 'otto@pec.it', categoria: 'cliente', sollecito1: null, sollecito2: null });
    await GIRO.giro(db, {});
    const mOtto = posta[posta.length - 1];
    ricevuta('accettazione', rifDi(mOtto));
    ricevuta('errore-consegna', rifDi(mOtto), { errore: 'no-dest', erroreEsteso: '5.1.1 - casella piena' });
    risposta({ da: 'otto@pec.it', oggetto: 'Riscontro', inRisposta: 'opec-' + rifDi(mOtto) });
    await LETTORE.giro(db, { forza: true });
    await cronGiro();
    const nAdmin = perChi('a.missori@emvas.tax');
    verifica('all\'amministratore che ha inviato, come a tutti: la ricevuta di accettazione, la PEC non consegnata e la risposta', h1.ok && nAdmin.length === 1 && /3 novità/.test(nAdmin[0].subject) && nAdmin[0].text.indexOf('PEC NON ARRIVATE') > 0 && nAdmin[0].text.indexOf('RISPOSTE ARRIVATE') > 0
        && /Ricevuta di accettazione, /.test(nAdmin[0].text) && (nAdmin[0].attachments || []).map(f => f.filename.replace(/RVL-\w+/, 'RVL')).sort().join('|') === 'Avviso di mancata consegna - RVL - Cliente Otto.eml|Ricevuta di accettazione - RVL - Cliente Otto.eml', [nAdmin.map(m => m.subject), (nAdmin[0] || {}).attachments]);
    verifica('gli errori del portale non arrivano piu\' al titolare ma alla casella dello studio', avvisi.every(m => m.to.indexOf('a.missori@emvas.tax') < 0 && m.to.indexOf(STUDIO) === 0));
    F.stato.rifiutaAvvisi = true;
    const i1 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Cliente Nove', pec: 'nove@pec.it', categoria: 'cliente', sollecito1: null, sollecito2: null });
    await GIRO.giro(db, {});
    risposta({ da: 'nove@pec.it', oggetto: 'Riscontro Vostra' });
    await LETTORE.giro(db, { forza: true });
    const ko = await cronGiro();
    F.stato.rifiutaAvvisi = false;
    verifica('se la posta non parte l\'avviso resta in coda', i1.ok && ko.avvisiUtenti.ok === false && perChi('anna@studio.it').length === 1);
    await cronGiro();
    verifica('e parte al giro dopo', perChi('anna@studio.it').length === 2 && /risposta di Cliente Nove/.test(perChi('anna@studio.it')[1].subject));
    // gli errori nati qui (la lettera dell'amministratore non consegnata) si chiudono: la sezione dopo riparte pulita
    const apertiOra = (await chiama('a.missori@emvas.tax', { azione: 'errori' })).aperti;
    verifica('la PEC non consegnata dell\'amministratore e\' nel registro', apertiOra.some(x => x.tipo === 'recapito' && x.destinatario === 'Cliente Otto'));
    await chiama('a.missori@emvas.tax', { azione: 'errore-risolvi', ids: apertiOra.map(x => x.id) });
    await cronGiro();
    nAvvisi = avvisi.length;

    // ---------- 12. supervisori, riepilogo, cancellazione ----------
    verifica('solo l\'amministratore nomina i supervisori', (await chiama('anna@studio.it', { azione: 'supervisori', supervisori: ['sara@studio.it'] })).http === 403);
    verifica('un supervisore deve avere un accesso', (await chiama('a.missori@emvas.tax', { azione: 'supervisori', supervisori: ['nessuno@studio.it'] })).http === 400);
    verifica('supervisore nominato', (await chiama('a.missori@emvas.tax', { azione: 'supervisori', supervisori: ['Sara@studio.it'] })).supervisori.join() === 'sara@studio.it');
    verifica('solo l\'amministratore decide chi riceve gli avvisi', (await chiama('sara@studio.it', { azione: 'avvisi-errori', supervisori: true })).http === 403);
    const av = await chiama('a.missori@emvas.tax', { azione: 'avvisi-errori', supervisori: true });
    verifica('avvisi anche ai supervisori', av.ok && av.avvisiErrori.destinatari.join() === STUDIO + ',sara@studio.it');
    await require('../lib/circ-errori').segna(db, { chiave: 'prova~supervisori', tipo: 'servizio', titolo: 'Errore di prova' });
    await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    verifica('l\'email arriva alla casella dello studio e al supervisore', avvisi.length === nAvvisi + 1 && avvisi[avvisi.length - 1].to === STUDIO + ', sara@studio.it');
    verifica('il supervisore vede il registro e spunta', (await chiama('sara@studio.it', { azione: 'errori' })).aperti.length === 1
        && (await chiama('sara@studio.it', { azione: 'errore-risolvi', ids: (await chiama('sara@studio.it', { azione: 'errori' })).aperti.map(x => x.id) })).risolti === 1);
    st = await chiama('sara@studio.it', { azione: 'stato' });
    verifica('il supervisore vede tutto, ma non e\' amministratore', st.profilo.vedeTutto && !st.profilo.admin && st.incarichi.length === 2 && st.supervisori === undefined);
    verifica('il supervisore vede le non associate', (await chiama('sara@studio.it', { azione: 'non-associate' })).ok === true);
    verifica('il supervisore non cancella', (await chiama('sara@studio.it', { azione: 'cancella-incarico', incaricoId: 'inc-alfa', conferma: 'CANCELLA' })).http === 403);
    st = await chiama('a.missori@emvas.tax', { azione: 'stato' });
    const cAlfa = st.incarichi.find(i => i.id === 'inc-alfa').conteggi;
    verifica('riepilogo dell\'amministratore per incarico', cAlfa.totale === 3 && cAlfa.risposte === 3 && cAlfa.sollecito1.inviati === 1 && cAlfa.sollecito2.bloccati === 2, cAlfa);
    const perCod = await chiama('a.missori@emvas.tax', { azione: 'per-codice', codice: a1.codice.replace('-', ' ').toLowerCase() });
    verifica('lettera trovata dal riferimento', perCod.ok && perCod.scheda.id === a1.id);
    verifica('la cancellazione vuole la conferma', (await chiama('a.missori@emvas.tax', { azione: 'cancella-incarico', incaricoId: 'inc-alfa' })).http === 400);
    const canc = await chiama('a.missori@emvas.tax', { azione: 'cancella-incarico', incaricoId: 'inc-alfa', conferma: 'CANCELLA' });
    F.autorizzaIncarichi(['inc-alfa']);     // l'autorizzazione va via con i dati dell'incarico: per riprendere se ne carica un'altra
    const tolteAlfa = [a1.id, a2.id, a3.id];
    const rimaste = [...dati.keys()].filter(k => /^circ(Riferimenti|Messaggi)\//.test(k) && tolteAlfa.indexOf(dati.get(k).invio) >= 0);
    verifica('incarico cancellato: schede, PDF e indice', canc.ok && canc.tolte === 3 && (await scheda(a1.id)) === null && rimaste.length === 0 && ![...dati.keys()].some(k => k.indexOf('circInvii/' + a1.id + '/') === 0), rimaste);
    verifica('l\'altro incarico resta', (await scheda(b1.id)) !== null);
    verifica('con l\'incarico se ne vanno anche i suoi errori', ![...dati.keys()].some(k => /^circErrori\//.test(k) && dati.get(k).incaricoId === 'inc-alfa') && [...dati.keys()].some(k => /^circErrori\//.test(k) && dati.get(k).incaricoId === 'inc-beta'));

    // ---------- 12b. la bozza delle nuove lettere, salvata sul portale ----------
    const PDFB = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(650 * 1024, 66)]);        // due pezzi
    const PDFP = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(3000, 67)]);
    const bz = (chi, corpo) => chiama(chi, Object.assign({ incaricoId: 'inc-alfa', ambito: 'obbligatorie' }, corpo));
    const bozzaDiMarta = async () => (await bz('marta@studio.it', { azione: 'bozza-leggi' })).bozza;
    const chiaviBozze = re => [...dati.keys()].filter(k => /^circBozze\//.test(k) && (!re || re.test(k)));
    const righeB = [
        { id: 'r1', categoria: 'banca', nome: 'Banca Bozza S.p.A.', pec: 'bozza@pec.it', saldo: '', nota: 'c/c 77', file: { nome: 'bozza.pdf', peso: PDFB.length } },
        { id: 'r2', categoria: 'legale', nome: 'Studio a metà', pec: '', saldo: '', nota: '' },
        { id: 'r3', categoria: 'cliente', nome: 'Fuori area', pec: 'x@pec.it' },
        { id: 'non valido!', categoria: 'banca', nome: 'Riga senza un id buono' }
    ];
    verifica('lo stato dice per quanto resta una bozza', (await chiama('marta@studio.it', { azione: 'stato' })).limiti.bozzaGiorni === 30);
    verifica('nessuna bozza all\'inizio', (await bozzaDiMarta()) === null);
    verifica('la bozza e\' solo per gli incarichi che si seguono', (await chiama('marta@studio.it', { azione: 'bozza-leggi', incaricoId: 'inc-beta', ambito: 'obbligatorie' })).http === 403);
    verifica('la bozza vuole la sua area', (await chiama('marta@studio.it', { azione: 'bozza-leggi', incaricoId: 'inc-alfa', ambito: 'boh' })).http === 400);
    let sv = await bz('marta@studio.it', { azione: 'bozza-salva', base: 0, bozza: { righe: righeB, date: { 'pc-n-scad': '2027-06-01', 'x y': '2027-06-01', 'pc-n-bil': 'oggi' }, s1: true, s2: false, aperte: ['banca', 'legale', 'cliente'] } });
    let lb = await bozzaDiMarta();
    verifica('bozza salvata, anche con una riga a meta\'', sv.ok && sv.versione === 1 && lb.righe.length === 2 && lb.righe[1].nome === 'Studio a metà' && lb.righe[1].pec === '', lb && lb.righe);
    verifica('quello che non e\' dell\'area o non e\' una data viene scartato', lb.aperte.join() === 'banca,legale' && lb.s2 === false && lb.date['pc-n-scad'] === '2027-06-01' && lb.date['pc-n-bil'] === '' && !('x y' in lb.date), lb);
    verifica('la bozza di Marta non e\' quella di Luca', (await bz('luca@studio.it', { azione: 'bozza-leggi' })).bozza === null);
    verifica('ne\' quella dell\'altra area', (await chiama('marta@studio.it', { azione: 'bozza-leggi', incaricoId: 'inc-alfa', ambito: 'clientiFornitori' })).bozza === null);
    const pezzoB = n => PDFB.slice(n * C.LIMITI.pezzoByte, (n + 1) * C.LIMITI.pezzoByte).toString('base64');
    verifica('un file che non e\' un PDF non entra in bozza', (await bz('marta@studio.it', { azione: 'bozza-pdf', riga: 'r1', nome: 'x.pdf', dimensione: 2000, n: 0, dati: Buffer.alloc(2000, 65).toString('base64') })).http === 400 && !(await bozzaDiMarta()).pdf.r1);
    verifica('un PDF troppo grande non entra in bozza', (await bz('marta@studio.it', { azione: 'bozza-pdf', riga: 'r1', nome: 'x.pdf', dimensione: C.LIMITI.pdfMaxByte + 1, n: 0, dati: '' })).http === 413);
    let up = await bz('marta@studio.it', { azione: 'bozza-pdf', riga: 'r1', nome: 'bozza.pdf', dimensione: PDFB.length, n: 0, dati: pezzoB(0) });
    verifica('primo pezzo: il PDF e\' in arrivo, non ancora pronto', up.ok && up.completo === false && (await bozzaDiMarta()).pdf.r1.pronto === false);
    verifica('finche\' non e\' completo non si riapre', (await bz('marta@studio.it', { azione: 'bozza-pdf-leggi', riga: 'r1', n: 0 })).http === 404);
    up = await bz('marta@studio.it', { azione: 'bozza-pdf', riga: 'r1', nome: 'bozza.pdf', dimensione: PDFB.length, n: 1, dati: pezzoB(1) });
    lb = await bozzaDiMarta();
    verifica('PDF completo sul portale, e la versione delle righe non cambia', up.ok && up.completo === true && lb.pdf.r1.pronto === true && lb.pdf.r1.byte === PDFB.length && lb.versione === 1, lb.pdf);
    const p0 = await bz('marta@studio.it', { azione: 'bozza-pdf-leggi', riga: 'r1', n: 0 }), p1 = await bz('marta@studio.it', { azione: 'bozza-pdf-leggi', riga: 'r1', n: 1 });
    verifica('da un altro computer il PDF si riapre identico', p0.ok && p0.pezzi === 2 && p0.nome === 'bozza.pdf' && Buffer.concat([Buffer.from(p0.dati, 'base64'), Buffer.from(p1.dati, 'base64')]).equals(PDFB));
    verifica('il PDF della bozza di Marta non lo apre Luca', (await bz('luca@studio.it', { azione: 'bozza-pdf-leggi', riga: 'r1', n: 0 })).http === 404);
    sv = await bz('marta@studio.it', { azione: 'bozza-salva', base: 1, bozza: { righe: [righeB[0], Object.assign({}, righeB[1], { pec: 'studio@pec.it' })] } });
    verifica('secondo salvataggio: versione 2, il PDF resta', sv.ok && sv.versione === 2 && (await bozzaDiMarta()).pdf.r1.pronto === true);
    const conflitto = await bz('marta@studio.it', { azione: 'bozza-salva', base: 1, bozza: { righe: [righeB[0]] } });
    verifica('chi salva da una versione superata viene fermato, e niente si perde', conflitto.ok === false && conflitto.conflitto === true && conflitto.versione === 2 && conflitto.http === 200 && (await bozzaDiMarta()).righe.length === 2, conflitto);
    await bz('marta@studio.it', { azione: 'bozza-pdf', riga: 'r2', nome: 'studio.pdf', dimensione: PDFP.length, n: 0, dati: PDFP.toString('base64') });
    verifica('un PDF piccolo sale in un pezzo solo', (await bozzaDiMarta()).pdf.r2.pronto === true && chiaviBozze(/\/pdf\/r2~/).length === 1);
    // al posto del PDF lungo se ne carica uno corto: il pezzo in piu' non resta
    await bz('marta@studio.it', { azione: 'bozza-pdf', riga: 'r1', nome: 'corto.pdf', dimensione: PDFP.length, n: 0, dati: PDFP.toString('base64') });
    verifica('cambiando il PDF di una riga i pezzi di prima non restano', chiaviBozze(/\/pdf\/r1~/).length === 1 && (await bozzaDiMarta()).pdf.r1.nome === 'corto.pdf');
    for (let n = 0; n < 2; n++) await bz('marta@studio.it', { azione: 'bozza-pdf', riga: 'r1', nome: 'bozza.pdf', dimensione: PDFB.length, n: n, dati: pezzoB(n) });
    sv = await bz('marta@studio.it', { azione: 'bozza-salva', base: 2, bozza: { righe: [righeB[0]] } });
    lb = await bozzaDiMarta();
    verifica('tolta una riga, se ne va anche il suo PDF', sv.ok && sv.versione === 3 && !lb.pdf.r2 && chiaviBozze(/\/pdf\/r2~/).length === 0 && chiaviBozze(/\/pdf\/r1~/).length === 2);
    // l'invio: la lettera prende il PDF dalla bozza, senza che risalga dal browser
    const cr = await chiama('marta@studio.it', { azione: 'crea', incaricoId: 'inc-alfa', destinatario: 'Banca Bozza S.p.A.', pec: 'bozza@pec.it', categoria: 'banca', bilancio: '2026-12-31', scadenza: C.aggiungiGiorni(C.giornoRoma(), 10), allegatoNome: 'bozza.pdf', allegatoDimensione: PDFB.length });
    verifica('la bozza di un altro non serve a niente', (await bz('luca@studio.it', { azione: 'allegato-da-bozza', id: cr.id, riga: 'r1' })).http === 404);
    verifica('una riga senza PDF non fa partire la lettera', (await bz('marta@studio.it', { azione: 'allegato-da-bozza', id: cr.id, riga: 'r9' })).http === 404 && (await scheda(cr.id)).stato === 'bozza');
    const ab = await bz('marta@studio.it', { azione: 'allegato-da-bozza', id: cr.id, riga: 'r1' });
    s = await scheda(cr.id);
    verifica('la lettera prende il PDF dalla bozza ed entra in coda', ab.ok && ab.completo === true && s.stato === 'coda' && s.allegato.sha256 === crypto.createHash('sha256').update(PDFB).digest('hex') && (await DATI.leggiAllegato(db, cr.id, s.allegato.pezzi)).equals(PDFB), ab);
    verifica('la riga inviata esce dalla bozza; vuota, la bozza non resta', ab.versione === 0 && (await bozzaDiMarta()) === null && chiaviBozze().length === 0, chiaviBozze());
    // con i dati dell'incarico se ne vanno anche le bozze di chi ci lavorava
    await bz('marta@studio.it', { azione: 'bozza-salva', base: 0, bozza: { righe: [righeB[0]] } });
    await bz('marta@studio.it', { azione: 'bozza-pdf', riga: 'r1', nome: 'studio.pdf', dimensione: PDFP.length, n: 0, dati: PDFP.toString('base64') });
    await chiama('luca@studio.it', { azione: 'bozza-salva', incaricoId: 'inc-alfa', ambito: 'clientiFornitori', base: 0, bozza: { righe: [{ id: 'k1', categoria: 'cliente', nome: 'Cliente in bozza', pec: 'c@pec.it', saldo: '1.200,00' }] } });
    await chiama('luca@studio.it', { azione: 'bozza-salva', incaricoId: 'inc-beta', ambito: 'obbligatorie', base: 0, bozza: { righe: [{ id: 'b1', categoria: 'banca', nome: 'Banca di Beta', pec: 'beta@pec.it' }] } });
    verifica('tre bozze: due persone, due aree, due incarichi', chiaviBozze(/^circBozze\/[^/]+$/).length === 3);
    verifica('svuotare la bozza la toglie', (await chiama('luca@studio.it', { azione: 'bozza-togli', incaricoId: 'inc-alfa', ambito: 'clientiFornitori' })).ok && chiaviBozze(/^circBozze\/[^/]+$/).length === 2);
    await chiama('luca@studio.it', { azione: 'bozza-salva', incaricoId: 'inc-alfa', ambito: 'clientiFornitori', base: 0, bozza: { righe: [{ id: 'k1', categoria: 'cliente', nome: 'Cliente in bozza', pec: 'c@pec.it' }] } });
    const canc2 = await chiama('a.missori@emvas.tax', { azione: 'cancella-incarico', incaricoId: 'inc-alfa', conferma: 'CANCELLA' });
    F.autorizzaIncarichi(['inc-alfa']);     // l'autorizzazione va via con i dati dell'incarico: per riprendere se ne carica un'altra
    verifica('cancellato l\'incarico, le sue bozze (righe e PDF) non restano; quelle degli altri si\'', canc2.ok && canc2.tolte === 1 && chiaviBozze().length === 1 && dati.get(chiaviBozze()[0]).incaricoId === 'inc-beta', chiaviBozze());

    // ---------- 12c. il registro delle operazioni ----------
    const registro = (azione, filtro) => [...dati.keys()].filter(k => /^circRegistro\//.test(k)).map(k => dati.get(k)).filter(v => (!azione || v.azione === azione) && (!filtro || filtro(v)));
    const inCodaA1 = registro('lettera-in-coda', v => v.invio === a1.id)[0];
    verifica('una lettera messa in coda: chi, per chi, quale PDF', !!inCodaA1 && inCodaA1.da === 'marta@studio.it' && inCodaA1.incaricoId === 'inc-alfa' && inCodaA1.cliente === 'ALFA MECCANICA SRL' && inCodaA1.pec === 'banca@pec.it' && inCodaA1.ambito === 'obbligatorie' && /caricato dal computer/.test(inCodaA1.dettaglio) && inCodaA1.dati.sha256.length === 64 && inCodaA1.titolo === 'Lettera preparata e messa in coda', inCodaA1);
    const inCodaCr = registro('lettera-in-coda', v => v.invio === cr.id)[0];
    verifica('quella partita dalla bozza dice che il PDF viene da li\', con la sua impronta', !!inCodaCr && /preso dalla bozza/.test(inCodaCr.dettaglio) && inCodaCr.dati.sha256 === crypto.createHash('sha256').update(PDFB).digest('hex') && inCodaCr.dati.byte === PDFB.length);
    verifica('una lettera in bozza (mai arrivata in coda) non lascia la voce, una per ogni lettera in coda', registro('lettera-in-coda', v => v.invio === c1.id).length === 1 && registro('lettera-in-coda', v => v.invio === c2.id).length === 1 && registro('lettera-in-coda').every(v => v.invio && v.codice && v.da));
    const modReg = registro('solleciti-modificati', v => v.invio === c1.id)[0];
    verifica('date dei solleciti: resta scritto prima e dopo, e chi le ha cambiate', !!modReg && modReg.da === 'luca@studio.it' && modReg.ambito === 'clientiFornitori' && modReg.campi.length === 2 && modReg.campi[0].campo === 'Primo sollecito' && /20\/02\/2027/.test(modReg.campi[0].dopo) && modReg.campi[1].dopo === 'non previsto', modReg);
    verifica('una modifica rifiutata non lascia voci', registro('solleciti-modificati', v => v.invio === c1.id).length === 1);
    verifica('annullata una lettera in coda, e annullati i solleciti di una partita', registro('lettera-annullata', v => v.invio === c2.id && v.da === 'anna@studio.it').length === 1 && registro('solleciti-annullati', v => v.invio === c1.id && v.campi.length === 1 && /annullato/.test(v.campi[0].dopo)).length === 1);
    verifica('risposta a mano segnata (con la nota) e poi tolta', registro('risposta-manuale', v => v.invio === c1.id && /consegnata a mano al team/.test(v.dettaglio) && v.campi.some(x => /fermo/.test(x.dopo))).length === 1 && registro('risposta-manuale-tolta', v => v.invio === c1.id && /luca@studio.it/.test(v.dettaglio)).length === 1);
    const reinv = registro('lettera-reinviata')[0];
    verifica('reinvio: l\'indirizzo di prima e quello di dopo', !!reinv && reinv.campi[0].campo === 'PEC' && reinv.campi[0].prima !== reinv.campi[0].dopo && reinv.pec === reinv.campi[0].dopo, reinv);
    verifica('risposta associata a mano: quale messaggio, a quale lettera, da chi', registro('risposta-associata').length >= 1 && registro('risposta-associata').every(v => v.invio && /Messaggio di /.test(v.dettaglio) && v.da === 'a.missori@emvas.tax'), registro('risposta-associata'));
    verifica('errori spuntati e riaperti: con il titolo dell\'errore', registro('errore-risolto').length >= 2 && registro('errore-risolto', v => v.da === 'sara@studio.it' && /Errore di prova/.test(v.dettaglio)).length === 1 && registro('errore-riaperto').length === 1);
    verifica('supervisori e destinatari degli avvisi: solo i cambi riusciti', registro('supervisori').length === 1 && registro('supervisori')[0].campi[0].prima === 'nessuno' && registro('supervisori')[0].campi[0].dopo === 'sara@studio.it' && registro('avvisi-errori').length === 1 && registro('avvisi-errori')[0].campi[0].dopo === 'sì');
    const cancReg = registro('incarico-cancellato', v => v.incaricoId === 'inc-alfa').sort((x, y) => x.quando - y.quando);
    verifica('cancellati i dati di un incarico: nel registro resta il riepilogo di ogni lettera tolta', cancReg.length === 2 && cancReg[0].da === 'a.missori@emvas.tax' && cancReg[0].lettere.length === 3 && cancReg[0].lettere.every(l => l.codice && l.destinatario && l.pec && l.preparataDa && l.inviataIl > 0 && l.rispostaIl > 0) && cancReg[0].lettere.some(l => l.sollecito1Il > 0) && /3 lettere tolte/.test(cancReg[0].dettaglio), cancReg[0]);
    verifica('e delle bozze non inviate tolte con lui', cancReg[1].lettere.length === 1 && cancReg[1].lettere[0].codice === cr.codice && /2 bozze non inviate tolte/.test(cancReg[1].dettaglio), cancReg[1] && cancReg[1].dettaglio);
    verifica('le voci dell\'incarico cancellato restano, le lettere no', (await scheda(cr.id)) === null && registro(null, v => v.incaricoId === 'inc-alfa').length >= 7);
    verifica('una bozza svuotata lascia la voce, i salvataggi automatici no', registro('bozza-svuotata').length === 1 && registro('bozza-svuotata')[0].da === 'luca@studio.it' && registro('bozza-svuotata')[0].ambito === 'clientiFornitori' && /1 riga non inviata/.test(registro('bozza-svuotata')[0].dettaglio), registro('bozza-svuotata'));
    // chi lo legge
    const regAlfa = await chiama('marta@studio.it', { azione: 'registro', incaricoId: 'inc-alfa' });
    verifica('chi segue un incarico ne legge il registro, dal piu\' recente', regAlfa.ok && regAlfa.voci.length === registro(null, v => v.incaricoId === 'inc-alfa').length && regAlfa.voci.every((v, i) => v.incaricoId === 'inc-alfa' && (i === 0 || regAlfa.voci[i - 1].quando >= v.quando)) && regAlfa.voci[0].azione === 'incarico-cancellato' && regAlfa.voci[0].lettere.length === 1, regAlfa.voci && regAlfa.voci.length);
    verifica('non quello di un incarico che non segue, ne\' quello generale', (await chiama('marta@studio.it', { azione: 'registro', incaricoId: 'inc-beta' })).http === 403 && (await chiama('marta@studio.it', { azione: 'registro' })).http === 403);
    let paginaReg = await chiama('sara@studio.it', { azione: 'registro', limite: 5 });
    const voceLetta = {};
    let sfogliate = 0;
    verifica('chi vede tutto legge il registro generale, una pagina per volta', paginaReg.ok && paginaReg.voci.length === 5 && paginaReg.altre === true && paginaReg.prima > 0 && paginaReg.voci.every((v, i) => i === 0 || paginaReg.voci[i - 1].quando >= v.quando));
    while (paginaReg.ok && sfogliate++ < 60) {
        paginaReg.voci.forEach(v => { voceLetta[v.id] = 1; });
        if (!paginaReg.altre) break;
        paginaReg = await chiama('sara@studio.it', { azione: 'registro', limite: 5, prima: paginaReg.prima });
    }
    verifica('sfogliandolo tutto non si perde nessuna voce', Object.keys(voceLetta).length === registro().length, [Object.keys(voceLetta).length, registro().length]);
    verifica('nel registro generale ci sono anche le voci senza incarico (impostazioni, errori)', (await chiama('a.missori@emvas.tax', { azione: 'registro', limite: 500 })).voci.some(v => v.azione === 'supervisori' && !v.incaricoId));
    // se la voce non si riesce a scrivere l'azione vale lo stesso, e chi amministra lo viene a sapere
    const collVera = db.collection;
    db.collection = nome => (nome === 'circRegistro' ? { doc: () => ({ set: async () => { throw new Error('registro giu\''); } }) } : collVera(nome));
    const senzaReg = await chiama('anna@studio.it', { azione: 'risposta-manuale', id: c1.id, nota: 'registro spento' });
    db.collection = collVera;
    const erroreReg = [...dati.keys()].filter(k => /^circErrori\//.test(k)).map(k => dati.get(k)).filter(e => /non è stata scritta nel registro/.test(e.titolo || '') && e.stato === 'aperto');
    verifica('registro non scrivibile: l\'azione riesce lo stesso e nasce un errore da controllare', senzaReg.ok && (await scheda(c1.id)).risposta.nota === 'registro spento' && erroreReg.length === 1 && /risposta-manuale/.test(erroreReg[0].dettaglio), erroreReg);
    await chiama('a.missori@emvas.tax', { azione: 'errore-risolvi', ids: (await chiama('a.missori@emvas.tax', { azione: 'errori' })).aperti.map(x => x.id) });
    await chiama('anna@studio.it', { azione: 'risposta-manuale', id: c1.id, togli: true });

    // ---------- 12d. la pagina degli incarichi si apre in fretta, anche con tanti incarichi ----------
    // Luca nel team di altri 300 incarichi (4 dei quali con lettere): le letture non devono crescere con gli incarichi
    const tanti = incarichi.concat(Array.from({ length: 300 }, (_, i) => ({ id: 'inc-x' + i, cliente: 'SOCIETA ' + i + ' SRL', stato: 'attivo', respIncarico: i % 3 ? 'Verdi' : 'Bianchi', qualita: i % 5 ? 'Neri' : 'Bianchi', team: 'Bianchi' })));
    dati.set('archivio/incarichi', { json: JSON.stringify(tanti) });
    F.autorizzaIncarichi();     // le PEC partono solo con l'autorizzazione verificata
    await chiama('a.missori@emvas.tax', { azione: 'stato' });          // i conteggi lasciati da rifare dalle prove di prima
    for (let i = 0; i < 4; i++) await nuova('luca@studio.it', 'inc-x' + i, { destinatario: 'Banca ' + i, pec: 'banca' + i + '@pec.it' });
    F.letture.azzera();
    const stTanti = await chiama('luca@studio.it', { azione: 'stato' });
    const lettureStato = { documenti: F.letture.documenti, raccolte: F.letture.raccolte };
    verifica('chi segue 300 incarichi li vede tutti, con i conteggi di quelli che hanno lettere', stTanti.ok && stTanti.incarichi.length === 302 && stTanti.incarichi.filter(i => i.conteggi && i.conteggi.totale === 1).length === 4 && stTanti.incarichi.find(i => i.id === 'inc-x0').ruoli.join() === 'responsabile,qualita,team', stTanti.incarichi && stTanti.incarichi.length);
    // utenza, impostazioni, due anagrafiche, giro, lettore; la raccolta dei conteggi e quella delle
    // procedure che non si svolgono (una sola, per l'esercizio); piu' le 4 schede segnate da rifare
    verifica('e la pagina si apre con poche letture, non una per incarico', lettureStato.documenti <= 8 && lettureStato.raccolte <= 2 + 4, lettureStato);
    F.letture.azzera();
    await chiama('luca@studio.it', { azione: 'stato' });
    verifica('la seconda volta ancora meno: i conteggi sono gia\' fatti', F.letture.documenti <= 8 && F.letture.raccolte === 2, { documenti: F.letture.documenti, raccolte: F.letture.raccolte });
    avanti(GIORNO);
    F.letture.azzera();
    const stDomani = await chiama('luca@studio.it', { azione: 'stato' });
    verifica('il giorno dopo si rifanno solo i conteggi degli incarichi con lettere ancora senza risposta', stDomani.ok && F.letture.raccolte <= 2 + 4 && F.letture.documenti <= 8, { documenti: F.letture.documenti, raccolte: F.letture.raccolte });
    F.letture.azzera();
    const stAdmin = await chiama('a.missori@emvas.tax', { azione: 'stato' });
    verifica('anche per chi vede tutto: poche letture, qualunque sia il numero degli incarichi', stAdmin.ok && stAdmin.incarichi.length === 302 && F.letture.documenti <= 10 && F.letture.raccolte <= 4, { documenti: F.letture.documenti, raccolte: F.letture.raccolte });
    for (let i = 0; i < 4; i++) await chiama('a.missori@emvas.tax', { azione: 'cancella-incarico', incaricoId: 'inc-x' + i, conferma: 'CANCELLA' });
    dati.set('archivio/incarichi', { json: JSON.stringify(incarichi) });
    F.autorizzaIncarichi();     // le PEC partono solo con l'autorizzazione verificata

    // ---------- 12e. l'orario dei solleciti lo sceglie chi invia ----------
    const gS = C.giornoRoma(), piuS = n => C.aggiungiGiorni(gS, n);
    verifica('un orario che non esiste viene rifiutato', (await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Orario Sbagliato', pec: 'orario@pec.it', categoria: 'altro', scadenza: piuS(3), sollecito1: { data: piuS(4), ora: '25:10', scadenza: piuS(9) }, sollecito2: null })).http === 400);
    const o1 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Fornitore a Orario', pec: 'orario@pec.it', categoria: 'altro', scadenza: piuS(3), sollecito1: { data: piuS(4), ora: '10:30', scadenza: piuS(9) }, sollecito2: { data: piuS(10), scadenza: piuS(15) } });
    s = await scheda(o1.id);
    verifica('l\'orario scelto resta sulla scheda; senza orario valgono le 9:00', o1.ok && s.passi.sollecito1.ora === '10:30' && s.passi.sollecito1.previsto === C.istanteRoma(piuS(4), 10, 30) && s.passi.sollecito2.ora === '09:00' && s.passi.sollecito2.previsto === C.istanteRoma(piuS(10), 9), s.passi);
    verifica('lo stesso istante scritto come orario', C.istanteRoma('2027-07-01', '10:30') === C.istanteRoma('2027-07-01', 10, 30) && new DateVera(C.istanteRoma('2027-07-01', '10:30')).toISOString() === '2027-07-01T08:30:00.000Z');
    await GIRO.giro(db, {});
    const primaOrario = posta.length;
    alle(piuS(4) + 'T10:00:00+01:00');
    await GIRO.giro(db, {});
    verifica('alle 10:00 il sollecito delle 10:30 non parte', posta.length === primaOrario && (await scheda(o1.id)).passi.sollecito1.stato === 'programmato');
    alle(piuS(4) + 'T10:31:00+01:00');
    await GIRO.giro(db, {});
    verifica('alle 10:31 parte', posta.length === primaOrario + 1 && /^SOLLECITO - /.test(posta[posta.length - 1].subject) && posta[posta.length - 1].to === 'orario@pec.it' && (await scheda(o1.id)).passi.sollecito1.stato === 'inviato', posta.slice(primaOrario).map(m => m.subject));
    const modO = await chiama('anna@studio.it', { azione: 'solleciti', id: o1.id, sollecito2: { data: piuS(11), ora: '15:45', scadenza: piuS(16) } });
    verifica('cambiando la data si puo\' cambiare anche l\'orario', modO.ok && modO.scheda.passi.sollecito2.ora === '15:45' && (await scheda(o1.id)).prossimo === C.istanteRoma(piuS(11), 15, 45), modO.scheda && modO.scheda.passi.sollecito2);
    const modO2 = await chiama('anna@studio.it', { azione: 'solleciti', id: o1.id, sollecito2: { data: piuS(12), scadenza: piuS(17) } });
    verifica('senza indicarlo resta l\'orario che aveva', modO2.ok && modO2.scheda.passi.sollecito2.ora === '15:45' && modO2.scheda.passi.sollecito2.data === piuS(12));
    verifica('nel registro il sollecito e\' scritto con il suo orario', registro('solleciti-modificati', v => v.invio === o1.id).some(v => /alle 15:45/.test(v.campi[0].dopo)) && registro('lettera-in-coda', v => v.invio === o1.id)[0].dettaglio.indexOf('alle 10:30') > 0);
    verifica('un orario sbagliato nella modifica viene rifiutato', (await chiama('anna@studio.it', { azione: 'solleciti', id: o1.id, sollecito2: { data: piuS(12), ora: 'pomeriggio', scadenza: piuS(17) } })).http === 400);
    await chiama('anna@studio.it', { azione: 'annulla', id: o1.id });           // niente resta in programma per le prove che seguono
    // la bozza conserva le date di ogni riga
    await chiama('anna@studio.it', { azione: 'bozza-salva', incaricoId: 'inc-beta', ambito: 'obbligatorie', base: 0, bozza: { righe: [{ id: 'd1', categoria: 'banca', nome: 'Banca con le sue date', pec: 'date@pec.it', scad: '2027-05-10', s1d: '2027-05-11', s1o: '8:15', s1s: '2027-05-18', s2d: 'domani', s2o: '99:00', s2s: '' }] } });
    const rigaD = (await chiama('anna@studio.it', { azione: 'bozza-leggi', incaricoId: 'inc-beta', ambito: 'obbligatorie' })).bozza.righe[0];
    verifica('la bozza conserva termine, data e orario dei solleciti di ogni riga, e scarta quello che non e\' una data o un orario', rigaD.scad === '2027-05-10' && rigaD.s1d === '2027-05-11' && rigaD.s1o === '08:15' && rigaD.s1s === '2027-05-18' && rigaD.s2d === '' && rigaD.s2o === '' && rigaD.s2s === '', rigaD);
    await chiama('anna@studio.it', { azione: 'bozza-togli', incaricoId: 'inc-beta', ambito: 'obbligatorie' });

    // ---------- 12f. il gestore respinge il servizio: gli invii si fermano per un po' ----------
    const gP = C.giornoRoma();
    const pausa1 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Pausa Uno', pec: 'pausa.uno@pec.it', categoria: 'altro', scadenza: C.aggiungiGiorni(gP, 5), sollecito1: null, sollecito2: null });
    const pausa2 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Pausa Due', pec: 'pausa.due@pec.it', categoria: 'altro', scadenza: C.aggiungiGiorni(gP, 5), sollecito1: null, sollecito2: null });
    let tentativi = 0;
    F.stato.rifiuta = () => { tentativi++; return Object.assign(new Error('554 5.7.1 Indirizzo IP bloccato temporaneamente per sospetto abuso. Contattare assistenza e utilizzare la Webmail'), { responseCode: 554 }); };
    const primaPausa = posta.length, t0 = Date.now();
    const r1 = await GIRO.giro(db, {});
    let sg = await GIRO.stato(db);
    verifica('indirizzo bloccato dal gestore: respinta la prima si prova la seconda, respinta anche quella il giro si ferma; le lettere restano in coda e parte una pausa di dieci minuti', r1.esito === 'fermato' && tentativi === 2 && posta.length === primaPausa && (await scheda(pausa1.id)).passi.primo.stato === 'coda' && (await scheda(pausa2.id)).passi.primo.stato === 'coda' && sg.sospesoFino === t0 + 10 * MIN && sg.rifiuti === 1, [r1.esito, tentativi, sg.sospesoFino - t0, sg.rifiuti]);
    verifica('la spiegazione dice che cos\'e\', e che non dipende dalle lettere', /indirizzo di rete/.test(r1.spiegazione) && /non dipende dalle lettere/.test(r1.spiegazione) && /si riprova alle \d\d:\d\d/.test(r1.msg), r1.msg);
    avanti(5 * MIN);
    const cronP = await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    verifica('al giro dopo, in pausa: nessun altro tentativo verso il gestore', tentativi === 2 && cronP.invii.esito === 'sospeso', cronP.invii);
    const avviaP = await chiama('anna@studio.it', { azione: 'avvia' });
    verifica('chi preme Invia nel frattempo senza lettere nuove: quelle gia\' respinte non si ritentano, e si dice l\'ora del prossimo tentativo', avviaP.inviato === false && /si riprova alle \d\d:\d\d/.test(avviaP.msg) && tentativi === 2, avviaP.msg);
    verifica('lo stato dice che gli invii sono fermi e fino a quando', (await chiama('anna@studio.it', { azione: 'stato' })).giro.sospesoFino === t0 + 10 * MIN);
    verifica('riprovare a mano e\' di chi vede tutto', (await chiama('anna@studio.it', { azione: 'riprova-invii' })).http === 403 && tentativi === 2);
    const rip = await chiama('a.missori@emvas.tax', { azione: 'riprova-invii' });
    sg = await GIRO.stato(db);
    verifica('riprovando a mano mentre il gestore rifiuta ancora: la pausa raddoppia', rip.ok && rip.inviato === false && tentativi === 4 && sg.rifiuti === 2 && sg.sospesoFino === Date.now() + 20 * MIN, [tentativi, sg.rifiuti, sg.sospesoFino - Date.now()]);
    verifica('il tentativo a mano resta nel registro', registro('invii-riprovati').length === 1 && registro('invii-riprovati')[0].da === 'a.missori@emvas.tax' && /non riuscito/.test(registro('invii-riprovati')[0].dettaglio));
    const errPausa = [...dati.keys()].filter(k => /^circErrori\//.test(k)).map(k => dati.get(k)).filter(e => /sospeso gli invii/.test(e.titolo));
    verifica('nel registro degli errori: il testo del gestore, l\'ora del prossimo tentativo e la spiegazione', errPausa.length === 1 && errPausa[0].stato === 'aperto' && /554 5\.7\.1/.test(errPausa[0].dettaglio) && /riprova da solo alle \d\d:\d\d \(è il 2° rifiuto di fila\)/.test(errPausa[0].dettaglio) && /fuori dall'Italia/.test(errPausa[0].dettaglio) && /CIRC_PEC_PROXY\)\.$/.test(errPausa[0].dettaglio), errPausa.map(e => e.dettaglio));
    // un blocco che dura ore: la stessa lettera viene respinta piu' volte di quanti tentativi ha, e non deve finire "non partita"
    await chiama('a.missori@emvas.tax', { azione: 'annulla', id: pausa2.id });
    const primaLunga = tentativi;
    for (let i = 0; i < 5; i++) { avanti(61 * MIN); await chiama('x', {}, 'GET', { authorization: 'Bearer cron' }); }
    sg = await GIRO.stato(db);
    let sp = await scheda(pausa1.id);
    verifica('un blocco lungo non consuma i tentativi della lettera: dopo cinque rifiuti e\' ancora in coda', tentativi === primaLunga + 5 && sp.passi.primo.stato === 'coda' && sp.stato === 'coda' && (sp.passi.primo.tentativi || 0) === 0 && /554 5\.7\.1/.test(sp.passi.primo.errore) && sg.rifiuti === 7 && sg.sospesoFino === Date.now() + 60 * MIN, [tentativi - primaLunga, sp.passi.primo.stato, sp.passi.primo.tentativi, sg.rifiuti]);
    verifica('nessun avviso "non partita" a chi ha preparato la lettera', ![...dati.keys()].filter(k => /^circErrori\//.test(k)).map(k => dati.get(k)).some(e => e.invio === pausa1.id));
    const ripUna = await chiama('a.missori@emvas.tax', { azione: 'riprova-invii' });
    verifica('riprovando a mano la lettera respinta si ritenta davvero, senza aspettare', ripUna.inviato === false && tentativi === primaLunga + 6 && (await GIRO.stato(db)).rifiuti === 8, [tentativi - primaLunga, ripUna.msg]);
    // la coda si svuota mentre il gestore rifiuta: l'ultimo rifiuto resta scritto finche' una PEC non parte davvero
    const pausa3 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Pausa Tre', pec: 'pausa.tre@pec.it', categoria: 'altro', scadenza: C.aggiungiGiorni(gP, 5), sollecito1: null, sollecito2: null });
    await chiama('a.missori@emvas.tax', { azione: 'annulla', id: pausa3.id });
    await chiama('a.missori@emvas.tax', { azione: 'annulla', id: pausa1.id });
    const ripVuota = await chiama('a.missori@emvas.tax', { azione: 'riprova-invii' });
    sg = (await chiama('a.missori@emvas.tax', { azione: 'stato' })).giro;
    verifica('un giro che non trova niente da spedire non cancella l\'ultimo rifiuto', ripVuota.ok && tentativi === primaLunga + 6 && sg.rifiuto && /554 5\.7\.1/.test(sg.rifiuto.testo) && /indirizzo di rete/.test(sg.rifiuto.spiegazione) && sg.rifiuti === 8 && sg.sospesoFino > Date.now(), sg);
    const pausa4 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Pausa Quattro', pec: 'pausa.quattro@pec.it', categoria: 'altro', scadenza: C.aggiungiGiorni(gP, 5), sollecito1: null, sollecito2: null });
    const pausa5 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Pausa Cinque', pec: 'pausa.cinque@pec.it', categoria: 'altro', scadenza: C.aggiungiGiorni(gP, 5), sollecito1: null, sollecito2: null });
    F.stato.rifiuta = null;
    avanti(61 * MIN);
    await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    sg = await GIRO.stato(db);
    verifica('finita la pausa il giro riparte da solo, e la conta dei rifiuti si azzera', posta.length === primaPausa + 2 && (await scheda(pausa4.id)).passi.primo.stato === 'inviato' && (await scheda(pausa5.id)).passi.primo.stato === 'inviato' && sg.rifiuto === null && sg.sospesoFino === 0 && sg.rifiuti === 0, [posta.length - primaPausa, sg.sospesoFino, sg.rifiuti]);
    // ---------- 12g. il ponte: gli invii passano da un indirizzo italiano ----------
    verifica('senza la variabile gli invii partono direttamente, e lo stato lo dice', !F.trasporti.some(o => o.proxy) && (await chiama('a.missori@emvas.tax', { azione: 'stato' })).ponte === '');
    process.env.CIRC_PEC_PROXY = 'http://ponte:Segreta123@203.0.113.7:8443';
    const pt1 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Ponte Uno', pec: 'ponte.uno@pec.it', categoria: 'altro', scadenza: C.aggiungiGiorni(gP, 5), sollecito1: null, sollecito2: null });
    const primaPonte = F.trasporti.length;
    await GIRO.giro(db, {});
    const viaPonte = F.trasporti.slice(primaPonte).filter(o => o.host === 'smtps.pec.aruba.it');
    verifica('con il ponte la connessione al gestore passa di li\', verso lo stesso server e con la stessa cifratura', viaPonte.length === 1 && viaPonte[0].proxy === 'http://ponte:Segreta123@203.0.113.7:8443' && viaPonte[0].secure === true && viaPonte[0].port === 465 && (await scheda(pt1.id)).passi.primo.stato === 'inviato', viaPonte);
    const stPonteAdmin = await chiama('a.missori@emvas.tax', { azione: 'stato' }), stPonteTeam = await chiama('anna@studio.it', { azione: 'stato' });
    verifica('lo stato dice che il ponte e\' attivo; l\'indirizzo solo a chi vede tutto, le credenziali a nessuno', stPonteAdmin.ponte === 'attivo' && stPonteAdmin.ponteDove === '203.0.113.7:8443' && stPonteTeam.ponte === 'attivo' && stPonteTeam.ponteDove === '' && JSON.stringify(stPonteAdmin).indexOf('Segreta123') < 0 && JSON.stringify(stPonteTeam).indexOf('203.0.113') < 0);
    // il ponte non risponde: riguarda il servizio, non la lettera
    const pt2 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Ponte Due', pec: 'ponte.due@pec.it', categoria: 'altro', scadenza: C.aggiungiGiorni(gP, 5), sollecito1: null, sollecito2: null });
    F.stato.rifiuta = () => Object.assign(new Error('connect ECONNREFUSED 203.0.113.7:8443'), { code: 'ECONNREFUSED' });
    const rPonteGiu = await GIRO.giro(db, {});
    sp = await scheda(pt2.id);
    verifica('ponte spento: la lettera resta in coda, gli invii vanno in pausa e la spiegazione nomina il ponte', rPonteGiu.esito === 'fermato' && sp.passi.primo.stato === 'coda' && (sp.passi.primo.tentativi || 0) === 0 && (await GIRO.stato(db)).sospesoFino > Date.now() && /Non risponde il ponte/.test(rPonteGiu.spiegazione), rPonteGiu);
    verifica('l\'indirizzo del ponte non finisce nell\'avviso che leggono tutti', rPonteGiu.fermato.indexOf('203.0.113.7') < 0 && /\[ponte\]/.test(rPonteGiu.fermato) && JSON.stringify((await chiama('anna@studio.it', { azione: 'stato' })).giro).indexOf('203.0.113') < 0, rPonteGiu.fermato);
    F.stato.rifiuta = () => new Error('Invalid response from proxy: 407');
    const rPonte407 = await chiama('a.missori@emvas.tax', { azione: 'riprova-invii' });
    verifica('credenziali del ponte sbagliate: stesso trattamento', rPonte407.inviato === false && (await scheda(pt2.id)).passi.primo.stato === 'coda' && /utente e password/.test(rPonte407.spiegazione), rPonte407);
    F.stato.rifiuta = () => Object.assign(new Error('554 5.7.1 Indirizzo IP bloccato temporaneamente per sospetto abuso'), { responseCode: 554 });
    const rPonteIp = await chiama('a.missori@emvas.tax', { azione: 'riprova-invii' });
    verifica('il gestore respinge anche il ponte: la spiegazione dice di controllare che sia italiano', /anche passando dal ponte/.test(rPonteIp.spiegazione) && /italiano/.test(rPonteIp.spiegazione), rPonteIp.spiegazione);
    // la variabile scritta male: non si spedisce affatto (senza ponte tornerebbe il rifiuto del gestore)
    process.env.CIRC_PEC_PROXY = 'ponte 203.0.113.7';
    F.stato.rifiuta = null;
    const primaErrato = F.trasporti.length, postaErrato = posta.length;
    const rErrato = await chiama('a.missori@emvas.tax', { azione: 'riprova-invii' });
    const errPonte = [...dati.keys()].filter(k => /^circErrori\//.test(k)).map(k => dati.get(k)).filter(e => /ponte per gli invii/.test(e.titolo));
    verifica('variabile del ponte scritta male: niente invii, lettera in coda, errore nel registro, e lo stato lo dice', rErrato.inviato === false && /CIRC_PEC_PROXY/.test(rErrato.msg) && posta.length === postaErrato && !F.trasporti.slice(primaErrato).some(o => o.host === 'smtps.pec.aruba.it') && (await scheda(pt2.id)).passi.primo.stato === 'coda' && errPonte.length === 1 && (await chiama('a.missori@emvas.tax', { azione: 'stato' })).ponte === 'errato', [rErrato.msg, errPonte.length]);
    verifica('forme accettate e rifiutate della variabile', ['http://u:p@1.2.3.4:8443', 'https://u:p@ponte.example.it:443', 'http://1.2.3.4:3128'].every(v => { process.env.CIRC_PEC_PROXY = v; const c = C.configurazione(); return c.proxy === v && !c.proxyErrato && c.proxyDove.indexOf('@') < 0; })
        && ['socks5://u:p@1.2.3.4:1080', '1.2.3.4:8443', 'ftp://x', 'http://'].every(v => { process.env.CIRC_PEC_PROXY = v; const c = C.configurazione(); return c.proxyErrato && !c.proxy; }));
    process.env.CIRC_PEC_PROXY = 'http://ponte:Segreta123@203.0.113.7:8443';
    await chiama('a.missori@emvas.tax', { azione: 'riprova-invii' });
    verifica('rimessa a posto la variabile, la lettera parte dal ponte', (await scheda(pt2.id)).passi.primo.stato === 'inviato' && (await GIRO.stato(db)).rifiuto === null);
    delete process.env.CIRC_PEC_PROXY;
    verifica('un indirizzo che non esiste resta un errore della sola lettera', GIRO._interni.fermaTutto(Object.assign(new Error('550 5.1.1 User unknown'), { responseCode: 550 })) === false
        && GIRO._interni.fermaTutto(new Error('Invalid response from proxy: 407')) === true && GIRO._interni.fermaTutto(Object.assign(new Error('connect ECONNREFUSED 1.2.3.4:1'), { code: 'ECONNREFUSED' })) === true);
    // ---------- 12h. una PEC bloccata non tiene ferme le altre ----------
    const erroriDiLettera = id => [...dati.keys()].filter(k => /^circErrori\//.test(k)).map(k => dati.get(k)).filter(e => e.invio === id);
    const bloccaSolo = pec => msg => String(msg.to) === pec ? Object.assign(new Error('554 5.7.1 Messaggio bloccato per sospetto abuso'), { responseCode: 554 }) : null;
    const soloPrimo = { categoria: 'altro', scadenza: C.aggiungiGiorni(gP, 5), sollecito1: null, sollecito2: null };
    const bl1 = await nuova('anna@studio.it', 'inc-beta', Object.assign({ destinatario: 'Bloccata Uno', pec: 'bloccata.uno@pec.it' }, soloPrimo));
    avanti(1000);
    const bl2 = await nuova('anna@studio.it', 'inc-beta', Object.assign({ destinatario: 'Libera Due', pec: 'libera.due@pec.it' }, soloPrimo));
    avanti(1000);
    const bl3 = await nuova('anna@studio.it', 'inc-beta', Object.assign({ destinatario: 'Libera Tre', pec: 'libera.tre@pec.it' }, soloPrimo));
    F.stato.rifiuta = bloccaSolo('bloccata.uno@pec.it');
    const tBl = Date.now();
    const giroBl = await GIRO.giro(db, {});
    sg = await GIRO.stato(db);
    sp = await scheda(bl1.id);
    verifica('la prima lettera viene respinta: le altre due partono lo stesso, nello stesso giro', giroBl.esito === 'ok' && giroBl.inviate === 2 && giroBl.respinte === 1 && (await scheda(bl2.id)).passi.primo.stato === 'inviato' && (await scheda(bl3.id)).passi.primo.stato === 'inviato', [giroBl.esito, giroBl.inviate, giroBl.respinte]);
    verifica('gli invii non vanno in pausa e non compare l\'avviso di sospensione', sg.sospesoFino === 0 && sg.rifiuto === null && sg.rifiuti === 0 && !sg.ultimoGiro.fermato);
    verifica('la lettera respinta resta in coda con il motivo, il tentativo conta e si ritenta da sola dopo un quarto d\'ora', sp.passi.primo.stato === 'coda' && sp.passi.primo.propria === true && sp.passi.primo.tentativi === 1 && sp.passi.primo.previsto === tBl + 15 * MIN && /554 5\.7\.1/.test(sp.passi.primo.errore), sp.passi.primo);
    avanti(16 * MIN);
    const cronBl2 = await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    avanti(16 * MIN);
    await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    sg = await GIRO.stato(db);
    verifica('ritentata da sola e respinta ancora: nessuna pausa per le altre', cronBl2.invii.esito === 'ok' && cronBl2.invii.respinte === 1 && sg.sospesoFino === 0 && sg.rifiuto === null && (await scheda(bl1.id)).passi.primo.tentativi === 3, [cronBl2.invii, sg.sospesoFino]);
    avanti(16 * MIN);
    await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    sp = await scheda(bl1.id);
    verifica('al terzo rifiuto va in "non partita", con il motivo, e chi l\'ha preparata viene avvisato', sp.passi.primo.stato === 'errore' && sp.stato === 'errore' && /ha rifiutato questa lettera 3 volte mentre le altre partivano: 554 5\.7\.1/.test(sp.passi.primo.errore) && erroriDiLettera(bl1.id).length === 1 && (await GIRO.stato(db)).sospesoFino === 0, sp.passi.primo);
    // una lettera respinta quando e' sola in coda: non si puo' dire di chi sia il problema, quindi pausa; ma una lettera nuova si prova subito
    const blSola = await nuova('anna@studio.it', 'inc-beta', Object.assign({ destinatario: 'Bloccata Sola', pec: 'bloccata.sola@pec.it' }, soloPrimo));
    F.stato.rifiuta = bloccaSolo('bloccata.sola@pec.it');
    const giroSola = await GIRO.giro(db, {});
    sg = await GIRO.stato(db);
    verifica('respinta da sola: gli invii vanno in pausa e il tentativo non conta', giroSola.esito === 'fermato' && sg.sospesoFino === Date.now() + 10 * MIN && ((await scheda(blSola.id)).passi.primo.tentativi || 0) === 0);
    avanti(2 * MIN);
    const blNuova = await nuova('anna@studio.it', 'inc-beta', Object.assign({ destinatario: 'Nuova Uno', pec: 'nuova.uno@pec.it' }, soloPrimo));
    const avviaNuova = await chiama('anna@studio.it', { azione: 'avvia' });
    sg = await GIRO.stato(db);
    verifica('durante la pausa una lettera nuova si prova subito: parte, e la pausa finisce', avviaNuova.inviato === true && avviaNuova.inviate === 1 && (await scheda(blNuova.id)).passi.primo.stato === 'inviato' && sg.sospesoFino === 0 && sg.rifiuto === null && (await scheda(blSola.id)).passi.primo.stato === 'coda', [avviaNuova.esito, avviaNuova.inviate, sg.sospesoFino]);
    avanti(5 * MIN);
    const cronSola = await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    sg = await GIRO.stato(db);
    sp = await scheda(blSola.id);
    verifica('la lettera respinta prima, respinta di nuovo dopo che un\'altra e\' partita: il problema e\' suo, niente pausa', cronSola.invii.esito === 'ok' && sp.passi.primo.propria === true && sp.passi.primo.tentativi === 1 && sg.sospesoFino === 0 && sg.rifiuto === null, [cronSola.invii.esito, sp.passi.primo]);
    await chiama('a.missori@emvas.tax', { azione: 'annulla', id: blSola.id });
    // blocco di tutti: una lettera nuova provata in pausa conferma il blocco ma non sposta la fine della pausa
    let provatiBl = 0;
    F.stato.rifiuta = () => { provatiBl++; return Object.assign(new Error('554 5.7.1 Indirizzo IP bloccato temporaneamente per sospetto abuso'), { responseCode: 554 }); };
    const blGen1 = await nuova('anna@studio.it', 'inc-beta', Object.assign({ destinatario: 'Generale Uno', pec: 'generale.uno@pec.it' }, soloPrimo));
    await GIRO.giro(db, {});
    const finePausaGen = (await GIRO.stato(db)).sospesoFino;
    avanti(3 * MIN);
    const blGen2 = await nuova('anna@studio.it', 'inc-beta', Object.assign({ destinatario: 'Generale Due', pec: 'generale.due@pec.it' }, soloPrimo));
    const avviaGen = await chiama('anna@studio.it', { azione: 'avvia' });
    sg = await GIRO.stato(db);
    verifica('blocco di tutti: la lettera nuova viene provata una volta, respinta, e la pausa resta quella di prima', provatiBl === 2 && avviaGen.inviato === false && sg.sospesoFino === finePausaGen && sg.rifiuti === 1 && sg.rifiuto && (await scheda(blGen2.id)).passi.primo.stato === 'coda' && ((await scheda(blGen2.id)).passi.primo.tentativi || 0) === 0, [provatiBl, sg.sospesoFino - finePausaGen, sg.rifiuti]);
    const avviaGen2 = await chiama('anna@studio.it', { azione: 'avvia' });
    verifica('premere ancora Invia senza lettere nuove non fa altri tentativi', provatiBl === 2 && avviaGen2.inviato === false && /si riprova alle \d\d:\d\d/.test(avviaGen2.msg));
    F.stato.rifiuta = null;
    avanti(11 * MIN);
    await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    verifica('finito il blocco partono tutte e due, senza tentativi contati', (await scheda(blGen1.id)).passi.primo.stato === 'inviato' && (await scheda(blGen2.id)).passi.primo.stato === 'inviato' && (await GIRO.stato(db)).rifiuto === null);
    // quando il rifiuto riguarda di certo tutti (il gestore chiede di rallentare, il collegamento non si apre) non si prova la lettera dopo
    const blRit1 = await nuova('anna@studio.it', 'inc-beta', Object.assign({ destinatario: 'Ritmo Uno', pec: 'ritmo.uno@pec.it' }, soloPrimo));
    const blRit2 = await nuova('anna@studio.it', 'inc-beta', Object.assign({ destinatario: 'Ritmo Due', pec: 'ritmo.due@pec.it' }, soloPrimo));
    provatiBl = 0;
    F.stato.rifiuta = () => { provatiBl++; return Object.assign(new Error('421 4.7.0 Too many messages, slow down'), { responseCode: 421 }); };
    const giroRit = await GIRO.giro(db, {});
    verifica('il gestore chiede di rallentare: ci si ferma al primo rifiuto, senza provare la lettera dopo', giroRit.esito === 'fermato' && provatiBl === 1 && (await scheda(blRit2.id)).passi.primo.stato === 'coda' && (await GIRO.stato(db)).sospesoFino > Date.now());
    verifica('quali rifiuti riguardano di certo tutti', [Object.assign(new Error('x'), { code: 'ECONNREFUSED' }), new Error('Invalid response from proxy: 407'), Object.assign(new Error('554 5.7.1 IP bloccato'), { command: 'CONN' }), Object.assign(new Error('535 auth'), { code: 'EAUTH' })].every(e => GIRO._interni.bloccoCerto(e) === true)
        && GIRO._interni.bloccoCerto(Object.assign(new Error('554 5.7.1 Indirizzo IP bloccato temporaneamente per sospetto abuso'), { responseCode: 554, command: 'MAIL FROM' })) === false);
    F.stato.rifiuta = null;
    avanti(11 * MIN);
    await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    verifica('finita la pausa partono', (await scheda(blRit1.id)).passi.primo.stato === 'inviato' && (await scheda(blRit2.id)).passi.primo.stato === 'inviato');
    // ---------- 12i. i dati che chiede l'assistenza del gestore: da quale indirizzo, e quando ----------
    const fetchVero = global.fetch, chiesti = [];
    global.fetch = async u => { chiesti.push(String(u)); if (/checkip/.test(String(u))) throw new Error('giu'); return { text: async () => '3.71.10.20\n' }; };
    process.env.CIRC_IP_SERVIZI = 'https://checkip.amazonaws.com/, https://api.ipify.org/';
    process.env.VERCEL_REGION = 'fra1';
    const ip1 = await nuova('anna@studio.it', 'inc-beta', Object.assign({ destinatario: 'Indirizzo Uno', pec: 'indirizzo.uno@pec.it' }, soloPrimo));
    F.stato.rifiuta = () => Object.assign(new Error('554 5.7.1 Indirizzo IP bloccato temporaneamente per sospetto abuso'), { responseCode: 554 });
    await GIRO.giro(db, {});
    const stIpAdmin = await chiama('a.missori@emvas.tax', { azione: 'stato' }), stIpTeam = await chiama('anna@studio.it', { azione: 'stato' });
    verifica('indirizzo bloccato: il servizio rileva da quale indirizzo e\' uscito (se il primo servizio non risponde chiede al secondo) e da quale regione', stIpAdmin.giro.rifiuto.ip === '3.71.10.20' && stIpAdmin.giro.rifiuto.regione === 'fra1' && chiesti.length === 2 && stIpAdmin.giro.rifiuto.quando === Date.now(), [stIpAdmin.giro.rifiuto, chiesti]);
    verifica('l\'indirizzo lo vede chi parla con l\'assistenza, non il team', stIpTeam.giro.rifiuto && stIpTeam.giro.rifiuto.ip === '' && /554 5\.7\.1/.test(stIpTeam.giro.rifiuto.testo));
    chiesti.length = 0;
    global.fetch = async u => { chiesti.push(String(u)); return { text: async () => '<html>errore</html>' }; };
    avanti(11 * MIN);
    await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    verifica('se nessuno risponde con un indirizzo si fa a meno, e l\'invio non ne risente', (await GIRO.stato(db)).rifiuto.ip === '' && chiesti.length === 2 && (await scheda(ip1.id)).passi.primo.stato === 'coda');
    chiesti.length = 0;
    F.stato.rifiuta = () => Object.assign(new Error('421 4.7.0 Too many messages'), { responseCode: 421 });
    avanti(21 * MIN);
    await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    verifica('per gli altri rifiuti (rallentare, credenziali) l\'indirizzo non si chiede', chiesti.length === 0 && (await GIRO.stato(db)).rifiuto.ip === '' && (await GIRO.stato(db)).rifiuto.regione === '', [chiesti, (await GIRO.stato(db)).rifiuto]);
    global.fetch = fetchVero; process.env.CIRC_IP_SERVIZI = ''; delete process.env.VERCEL_REGION;
    F.stato.rifiuta = null;
    avanti(41 * MIN);
    await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    verifica('finito il blocco la lettera parte', (await scheda(ip1.id)).passi.primo.stato === 'inviato');
    // ---------- 12j. l'amministratore cancella e riassocia ----------
    const AD = 'a.missori@emvas.tax';
    const messaggio = ch => dati.get('circMessaggi/' + ch) || null;
    const am1 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Fornitore Giusto', pec: 'giusto@pec.it', categoria: 'altro' });
    const am2 = await nuova('anna@studio.it', 'inc-alfa', { destinatario: 'Fornitore Altro', pec: 'altro.fornitore@pec.it', categoria: 'altro' });
    await GIRO.giro(db, {});
    risposta({ da: 'giusto@pec.it', oggetto: 'Re: conferma - rif. ' + am1.codice });
    await LETTORE.giro(db, {});
    sp = await scheda(am1.id);
    const chRisp = sp.risposte[0].chiave;
    verifica('la risposta arriva sulla prima lettera e ne ferma i solleciti', sp.stato === 'risposta' && sp.risposte.length === 1 && sp.passi.sollecito1.stato === 'bloccato' && messaggio(chRisp).invio === am1.id);
    verifica('cancellare e riassociare e\' dell\'amministratore: il responsabile dell\'incarico non puo\'', (await chiama('anna@studio.it', { azione: 'risposta-sposta', id: am1.id, chiave: chRisp, a: am2.id })).http === 403
        && (await chiama('anna@studio.it', { azione: 'risposta-cancella', id: am1.id, chiave: chRisp })).http === 403 && (await chiama('anna@studio.it', { azione: 'risposta-dissocia', id: am1.id, chiave: chRisp })).http === 403
        && (await chiama('anna@studio.it', { azione: 'cancella-lettera', id: am1.id, conferma: true })).http === 403 && (await scheda(am1.id)).risposte.length === 1);
    verifica('spostare sulla stessa lettera o su una che non esiste: rifiutato, e la risposta resta dov\'e\'', (await chiama(AD, { azione: 'risposta-sposta', id: am1.id, chiave: chRisp, a: am1.id })).http === 400
        && (await chiama(AD, { azione: 'risposta-sposta', id: am1.id, chiave: chRisp, a: 'non-esiste' })).http === 404 && (await scheda(am1.id)).stato === 'risposta');
    const primaReg = registro().length;
    const spo = await chiama(AD, { azione: 'risposta-sposta', id: am1.id, chiave: chRisp, a: am2.id });
    sp = await scheda(am1.id);
    let sp2 = await scheda(am2.id);
    verifica('risposta spostata: la prima lettera torna senza risposta e i suoi solleciti ripartono', spo.ok && sp.risposta === null && sp.risposte.length === 0 && sp.stato !== 'risposta' && sp.passi.sollecito1.stato === 'programmato' && sp.passi.sollecito2.stato === 'programmato' && sp.prossimo === sp.passi.sollecito1.previsto, [spo, sp.stato, sp.passi.sollecito1]);
    verifica('sulla seconda la risposta c\'e\', associata a mano, e i solleciti si fermano', sp2.stato === 'risposta' && sp2.risposte.length === 1 && sp2.risposte[0].chiave === chRisp && sp2.risposte[0].via === 'manuale' && /a\.missori@emvas\.tax/.test(sp2.risposte[0].associataDa.da) && sp2.passi.sollecito1.stato === 'bloccato' && messaggio(chRisp).invio === am2.id && messaggio(chRisp).stato === 'associato');
    const vSpo = registro('risposta-spostata').slice(-1)[0], vArr = registro('risposta-associata').slice(-1)[0];
    verifica('nel registro: lo spostamento sull\'incarico di partenza (da quale lettera a quale) e l\'arrivo su quello di destinazione', registro().length === primaReg + 2 && vSpo.incaricoId === 'inc-beta' && vSpo.da === AD && vSpo.campi.length === 1 && vSpo.campi[0].prima.indexOf(am1.codice) === 0 && vSpo.campi[0].dopo.indexOf(am2.codice) === 0 && /giusto@pec\.it/.test(vSpo.dettaglio) && /torna senza risposta/.test(vSpo.dettaglio)
        && vArr.incaricoId === 'inc-alfa' && vArr.dettaglio.indexOf(am1.codice) > 0, [vSpo, vArr]);
    verifica('il testo della risposta si legge dalla lettera nuova, non piu\' dalla vecchia', (await chiama('anna@studio.it', { azione: 'leggi', id: am2.id, chiave: chRisp })).ok === true && (await chiama('anna@studio.it', { azione: 'leggi', id: am1.id, chiave: chRisp })).http === 404);
    // rimessa fra le non associate, e da li' associata di nuovo
    const dis = await chiama(AD, { azione: 'risposta-dissocia', id: am2.id, chiave: chRisp });
    sp2 = await scheda(am2.id);
    na = await chiama(AD, { azione: 'non-associate' });
    verifica('rimessa fra le non associate: esce dalla lettera, i solleciti ripartono, e l\'amministratore la ritrova con mittente, oggetto e allegato', dis.ok && sp2.risposta === null && sp2.risposte.length === 0 && sp2.passi.sollecito1.stato === 'programmato'
        && na.messaggi.length === 1 && na.messaggi[0].chiave === chRisp && na.messaggi[0].da === 'giusto@pec.it' && /rif\./.test(na.messaggi[0].oggetto) && na.messaggi[0].allegati.length === 1 && registro('risposta-dissociata').length === 1, na.messaggi);
    verifica('da li\' si legge e si associa di nuovo alla lettera giusta', (await chiama(AD, { azione: 'leggi', chiave: chRisp })).ok === true && (await chiama(AD, { azione: 'associa', chiave: chRisp, id: am1.id })).ok === true && (await scheda(am1.id)).stato === 'risposta' && (await chiama(AD, { azione: 'non-associate' })).messaggi.length === 0);
    // due risposte sulla stessa lettera: cancellandone una la lettera resta con risposta
    avanti(MIN);
    risposta({ da: 'giusto@pec.it', oggetto: 'Re: integrazione - rif. ' + am1.codice });
    await LETTORE.giro(db, {});
    sp = await scheda(am1.id);
    const chSeconda = sp.risposte.find(x => x.chiave !== chRisp).chiave;
    const can1 = await chiama(AD, { azione: 'risposta-cancella', id: am1.id, chiave: chSeconda, motivo: 'doppione' });
    sp = await scheda(am1.id);
    verifica('cancellata una risposta di due: la lettera resta con risposta e i solleciti restano fermi', can1.ok && sp.stato === 'risposta' && sp.risposte.length === 1 && sp.risposte[0].chiave === chRisp && sp.passi.sollecito1.stato === 'bloccato' && /resta con risposta/.test(registro('risposta-cancellata').slice(-1)[0].dettaglio) && /doppione/.test(registro('risposta-cancellata').slice(-1)[0].dettaglio));
    const can2 = await chiama(AD, { azione: 'risposta-cancella', id: am1.id, chiave: chRisp });
    sp = await scheda(am1.id);
    verifica('cancellata anche l\'ultima: la lettera torna senza risposta, il messaggio non torna fra le non associate', can2.ok && sp.risposta === null && sp.risposte.length === 0 && sp.passi.sollecito1.stato === 'programmato' && messaggio(chRisp).stato === 'scartato' && messaggio(chRisp).invio === '' && (await chiama(AD, { azione: 'non-associate' })).messaggi.length === 0 && registro('risposta-cancellata').length === 2);
    verifica('una risposta che non c\'e\' piu\' non si cancella due volte', (await chiama(AD, { azione: 'risposta-cancella', id: am1.id, chiave: chRisp })).http === 404);
    // cancellare una lettera
    risposta({ da: 'altro.fornitore@pec.it', oggetto: 'Re: rif. ' + am2.codice });
    await LETTORE.giro(db, {});
    const contiPrima = (await chiama(AD, { azione: 'stato' })).incarichi.find(i => i.id === 'inc-alfa').conteggi.totale;
    verifica('senza conferma la lettera non si cancella', (await chiama(AD, { azione: 'cancella-lettera', id: am2.id })).http === 400 && (await scheda(am2.id)) !== null);
    const chAm2 = (await scheda(am2.id)).risposte[0].chiave;
    const canL = await chiama(AD, { azione: 'cancella-lettera', id: am2.id, conferma: true, motivo: 'destinatario sbagliato' });
    const vCan = registro('lettera-cancellata').slice(-1)[0];
    verifica('lettera cancellata: via scheda, PDF, indice dei riferimenti e messaggi abbinati', canL.ok && canL.incaricoId === 'inc-alfa' && (await scheda(am2.id)) === null && ![...dati.keys()].some(k => k.indexOf('circInvii/' + am2.id) === 0) && !dati.has('circRiferimenti/c~' + am2.codice) && messaggio(chAm2) === null, [...dati.keys()].filter(k => k.indexOf(am2.id) >= 0));
    verifica('nel registro resta che cosa c\'era: destinatario, PEC, stato, risposta, e il motivo', registro('lettera-cancellata').length === 1 && vCan.da === AD && vCan.incaricoId === 'inc-alfa' && vCan.codice === am2.codice && vCan.lettere.length === 1 && vCan.lettere[0].codice === am2.codice && vCan.lettere[0].pec === 'altro.fornitore@pec.it' && vCan.lettere[0].inviataIl > 0 && vCan.lettere[0].rispostaIl > 0 && /destinatario sbagliato/.test(vCan.dettaglio) && /1 risposta/.test(vCan.dettaglio), vCan);
    verifica('i conteggi dell\'incarico si aggiornano', (await chiama(AD, { azione: 'stato' })).incarichi.find(i => i.id === 'inc-alfa').conteggi.totale === contiPrima - 1);
    risposta({ da: 'altro.fornitore@pec.it', oggetto: 'Re: ancora - rif. ' + am2.codice });
    await LETTORE.giro(db, {});
    na = await chiama(AD, { azione: 'non-associate' });
    verifica('una risposta arrivata dopo, per la lettera cancellata, finisce fra le non associate', na.messaggi.length === 1 && na.messaggi[0].da === 'altro.fornitore@pec.it');
    await chiama(AD, { azione: 'scarta', chiave: na.messaggi[0].chiave });
    verifica('una lettera che non esiste non si cancella', (await chiama(AD, { azione: 'cancella-lettera', id: am2.id, conferma: true })).http === 404);
    await chiama(AD, { azione: 'cancella-lettera', id: am1.id, conferma: true });

    // ---------- 12k. equity e founding partner: tutti gli incarichi, in sola visualizzazione ----------
    const personeOra = JSON.parse(dati.get('archivio/persone').json), incarichiOra = JSON.parse(dati.get('archivio/incarichi').json);
    dati.set('archivio/persone', { json: JSON.stringify(personeOra.concat([
        { id: 'pe1', nome: 'Blu', nomeProprio: 'Elena', email: 'elena@studio.it', attivo: true, equityPartner: true },
        { id: 'pe2', nome: 'Viola', nomeProprio: 'Piero', email: 'piero@studio.it', attivo: true, foundingPartner: true },
        { id: 'pe3', nome: 'Grigi', nomeProprio: 'Ada', email: 'ada@studio.it', attivo: false, equityPartner: true }
    ])) });
    dati.set('archivio/incarichi', { json: JSON.stringify(incarichiOra.concat([{ id: 'inc-pi', cliente: 'PI GRECO SRL', stato: 'attivo', respIncarico: 'Verdi', qualita: 'Blu', team: 'Bianchi' }])) });
    F.autorizzaIncarichi();     // le PEC partono solo con l'autorizzazione verificata
    ['elena', 'piero', 'ada'].forEach(n => dati.set('utenti/' + n + '@studio.it', { nome: n, ruolo: 'procuratore', attivo: true }));
    dati.set('utenti/ruolo.equity@studio.it', { nome: 'Ruolo Equity', ruolo: 'equity-partner', attivo: true });
    const pk1 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Visibile al Partner', pec: 'visibile@pec.it', categoria: 'altro' });
    await GIRO.giro(db, {});
    risposta({ da: 'visibile@pec.it', oggetto: 'Re: rif. ' + pk1.codice });
    await LETTORE.giro(db, {});
    const stE = await chiama('elena@studio.it', { azione: 'stato' });
    const incE = id => stE.incarichi.find(i => i.id === id);
    verifica('l\'equity partner vede tutti gli incarichi: in sola visualizzazione quelli in cui non ha un ruolo, in lavoro quello in cui e\' responsabile della qualita\'', stE.ok && stE.profilo.partner === true && stE.profilo.vedeTutto === false && stE.profilo.admin === false
        && incE('inc-alfa').soloLettura === true && incE('inc-beta').soloLettura === true && incE('inc-pi').soloLettura === false && incE('inc-pi').ruoli.join() === 'qualita' && !incE('inc-gamma') && incE('inc-beta').conteggi.totale >= 1, stE.incarichi.map(i => [i.id, i.soloLettura, i.ruoli]));
    const elE = await chiama('elena@studio.it', { azione: 'elenco', incaricoId: 'inc-beta' });
    const chPk = (await scheda(pk1.id)).risposte[0].chiave;
    verifica('legge invii e risposte: elenco, scheda della lettera, testo della risposta, registro dell\'incarico', elE.ok && elE.incarico.soloLettura === true && elE.schede.some(x => x.id === pk1.id) && (await chiama('elena@studio.it', { azione: 'dettaglio', id: pk1.id })).ok === true
        && (await chiama('elena@studio.it', { azione: 'leggi', id: pk1.id, chiave: chPk })).testo === 'Confermiamo il saldo indicato.' && (await chiama('elena@studio.it', { azione: 'registro', incaricoId: 'inc-beta' })).ok === true);
    const no = async corpo => { const r = await chiama('elena@studio.it', corpo); return r.http === 403 && /sola visualizzazione/.test(r.msg || ''); };
    const primaSola = JSON.stringify(await scheda(pk1.id)), regSola = registro().length;
    verifica('ma non modifica niente: nuove lettere, bozza, solleciti, annullamento, risposta a mano, reinvio', (await no({ azione: 'crea', incaricoId: 'inc-beta', destinatario: 'X', pec: 'x@pec.it', categoria: 'altro', bilancio: '2026-12-31', scadenza: C.aggiungiGiorni(C.giornoRoma(), 5), allegatoNome: 'x.pdf', allegatoDimensione: 100 }))
        && (await no({ azione: 'bozza-salva', incaricoId: 'inc-beta', ambito: 'obbligatorie', base: 0, bozza: { righe: [{ id: 'r1', categoria: 'banca', nome: 'B', pec: 'b@pec.it' }] } }))
        && (await no({ azione: 'bozza-leggi', incaricoId: 'inc-beta', ambito: 'obbligatorie' }))
        && (await no({ azione: 'solleciti', id: pk1.id, sollecito1: null, sollecito2: null })) && (await no({ azione: 'annulla', id: pk1.id }))
        && (await no({ azione: 'risposta-manuale', id: pk1.id, nota: 'x' })) && (await no({ azione: 'reinvia', id: pk1.id, pec: 'y@pec.it' }))
        && JSON.stringify(await scheda(pk1.id)) === primaSola && registro().length === regSola);
    verifica('non e\' "chi vede tutto": non associate, errori, registro generale e cancellazioni restano ad amministratore e supervisori', (await chiama('elena@studio.it', { azione: 'non-associate' })).http === 403 && (await chiama('elena@studio.it', { azione: 'errori' })).http === 403
        && (await chiama('elena@studio.it', { azione: 'registro' })).http === 403 && (await chiama('elena@studio.it', { azione: 'cancella-lettera', id: pk1.id, conferma: true })).http === 403 && (await chiama('elena@studio.it', { azione: 'riprova-invii' })).http === 403);
    const suo = await nuova('elena@studio.it', 'inc-pi', { destinatario: 'Lettera del Partner', pec: 'sua@pec.it', categoria: 'altro' });
    verifica('sull\'incarico in cui e\' responsabile della qualita\' lavora come gli altri', suo.ok === true && (await scheda(suo.id)).stato === 'coda' && (await chiama('elena@studio.it', { azione: 'annulla', id: suo.id })).ok === true);
    const stP = await chiama('piero@studio.it', { azione: 'stato' }), stR = await chiama('ruolo.equity@studio.it', { azione: 'stato' });
    verifica('lo stesso per il founding partner, e per chi ha il ruolo di accesso da partner', stP.profilo.partner === true && stP.incarichi.length === stE.incarichi.length && stP.incarichi.every(i => i.soloLettura === true)
        && stR.profilo.partner === true && stR.incarichi.length === stE.incarichi.length && stR.incarichi.every(i => i.soloLettura === true), [stP.incarichi.length, stR.incarichi.length]);
    const stA = await chiama('ada@studio.it', { azione: 'stato' }), stM = await chiama('marta@studio.it', { azione: 'stato' });
    verifica('una scheda non attiva non da\' la qualifica, e chi non e\' partner continua a vedere solo i suoi incarichi', stA.profilo.partner === false && stA.incarichi.length === 0 && stM.profilo.partner === false && stM.incarichi.map(i => i.id).join() === 'inc-alfa'
        && stM.incarichi.every(i => i.soloLettura === false) && (await chiama('marta@studio.it', { azione: 'elenco', incaricoId: 'inc-beta' })).http === 403, [stA.profilo, stM.incarichi.map(i => [i.id, i.soloLettura])]);
    verifica('per amministratore e supervisori nessun incarico e\' in sola visualizzazione', (await chiama(AD, { azione: 'stato' })).incarichi.every(i => i.soloLettura === false) && (await chiama(AD, { azione: 'stato' })).profilo.partner === false);
    await chiama(AD, { azione: 'cancella-lettera', id: pk1.id, conferma: true });
    await chiama(AD, { azione: 'cancella-lettera', id: suo.id, conferma: true });
    dati.set('archivio/persone', { json: JSON.stringify(personeOra) });
    dati.set('archivio/incarichi', { json: JSON.stringify(incarichiOra) });
    F.autorizzaIncarichi();     // le PEC partono solo con l'autorizzazione verificata

    // ---------- 12l. coordinatore e vice coordinatore territoriale: il territorio, in sola visualizzazione ----------
    dati.set('archivio/persone', { json: JSON.stringify(personeOra.concat([
        { id: 'pc1', nome: 'Marrone', nomeProprio: 'Carla', email: 'carla@studio.it', attivo: true, coordinatore: true, regioniCoordinate: ['Lombardia', 'Valle d\'Aosta'] },
        { id: 'pc2', nome: 'Arancio', nomeProprio: 'Dino', email: 'dino@studio.it', attivo: true, viceCoordinatore: true, regioniCoordinate: ['Lombardia'] },
        // coordinatore sulla scheda, ma entra con un altro ruolo di accesso
        { id: 'pc3', nome: 'Celeste', nomeProprio: 'Ivo', email: 'ivo@studio.it', attivo: true, coordinatore: true, regioniCoordinate: ['Lombardia'] },
        // entra da coordinatore, ma sulla scheda non ha regioni spuntate
        { id: 'pc4', nome: 'Rosa', nomeProprio: 'Lia', email: 'lia@studio.it', attivo: true, coordinatore: true, regioniCoordinate: [] },
        // l'amministratore che sulla scheda coordina una regione
        { id: 'pc5', nome: 'Missori', nomeProprio: 'Andrea', email: AD, attivo: true, coordinatore: true, regioniCoordinate: ['Lombardia'] }
    ])) });
    dati.set('archivio/incarichi', { json: JSON.stringify(incarichiOra.concat([
        { id: 'inc-lomb', cliente: 'LOMBARDA SPA', stato: 'attivo', regione: ' lombardia', respIncarico: 'Verdi', qualita: 'Neri', team: 'Bianchi' },
        { id: 'inc-vda', cliente: 'VALDOSTANA SRL', stato: 'attivo', regione: 'VALLE D\'AOSTA', respIncarico: 'Verdi', team: 'Bianchi' },
        { id: 'inc-lazio', cliente: 'LAZIALE SRL', stato: 'attivo', regione: 'Lazio', respIncarico: 'Verdi', team: 'Marrone' },
        { id: 'inc-mista', cliente: 'MISTA SRL', stato: 'attivo', regione: 'Lombardia', respIncarico: 'Verdi', qualita: 'Marrone', team: 'Bianchi' },
        { id: 'inc-prop', cliente: 'PROPOSTA LOMBARDA SRL', stato: 'proposta', regione: 'Lombardia', respIncarico: 'Verdi' },
        { id: 'inc-cit', cliente: 'CITATA SRL', stato: 'attivo', regione: 'Puglia', respIncarico: 'Verdi', coordinatore: 'Arancio' }
    ])) });
    F.autorizzaIncarichi();     // le PEC partono solo con l'autorizzazione verificata
    dati.set('utenti/carla@studio.it', { nome: 'Carla Marrone', ruolo: 'coordinatore', attivo: true });
    dati.set('utenti/dino@studio.it', { nome: 'Dino Arancio', ruolo: 'vicecoordinatore', attivo: true });
    dati.set('utenti/ivo@studio.it', { nome: 'Ivo Celeste', ruolo: 'procuratore', attivo: true });
    dati.set('utenti/lia@studio.it', { nome: 'Lia Rosa', ruolo: 'coordinatore', attivo: true });
    dati.set('utenti/senza.scheda@studio.it', { nome: 'Senza Scheda', ruolo: 'coordinatore', attivo: true });
    dati.set('utenti/aiuto@studio.it', { nome: 'Aiuto di Carla', ruolo: 'collaboratore', collaboratoreDi: 'carla@studio.it', attivo: true });
    const tk1 = await nuova('anna@studio.it', 'inc-lomb', { destinatario: 'Visibile al Coordinatore', pec: 'territorio@pec.it', categoria: 'altro' });
    const tk2 = await nuova('anna@studio.it', 'inc-beta', { destinatario: 'Fuori dal Territorio', pec: 'fuori@pec.it', categoria: 'altro' });
    await GIRO.giro(db, {});
    risposta({ da: 'territorio@pec.it', oggetto: 'Re: rif. ' + tk1.codice });
    await LETTORE.giro(db, {});
    const stC = await chiama('carla@studio.it', { azione: 'stato' });
    const incC = id => stC.incarichi.find(i => i.id === id);
    const idDi = st => (st.incarichi || []).map(i => i.id).sort().join();
    verifica('il coordinatore vede gli incarichi delle sue regioni (grafie diverse comprese) e i propri, non gli altri e non le proposte', stC.ok && idDi(stC) === 'inc-lazio,inc-lomb,inc-mista,inc-vda' && stC.profilo.vedeTutto === false && stC.profilo.partner === false && stC.profilo.admin === false, idDi(stC));
    verifica('quelli del territorio sono in sola visualizzazione e portano il segno del territorio, senza un ruolo di lavoro', incC('inc-lomb').soloLettura === true && incC('inc-lomb').territorio === true && incC('inc-lomb').ruoli.length === 0
        && incC('inc-vda').soloLettura === true && incC('inc-vda').territorio === true && incC('inc-lomb').conteggi.totale >= 1, stC.incarichi.map(i => [i.id, i.soloLettura, i.territorio, i.ruoli]));
    verifica('sui propri lavora, dentro e fuori dal territorio', incC('inc-lazio').soloLettura === false && incC('inc-lazio').ruoli.join() === 'team' && !incC('inc-lazio').territorio
        && incC('inc-mista').soloLettura === false && incC('inc-mista').ruoli.join() === 'qualita' && incC('inc-mista').territorio === true);
    verifica('il profilo dice che cosa coordina', !!stC.profilo.territorio && stC.profilo.territorio.vede === true && stC.profilo.territorio.vice === false && stC.profilo.territorio.regioni.join('|') === 'Lombardia|Valle d\'Aosta', stC.profilo);
    const elC = await chiama('carla@studio.it', { azione: 'elenco', incaricoId: 'inc-lomb' });
    const chTk = (await scheda(tk1.id)).risposte[0].chiave;
    verifica('legge invii e risposte del territorio: elenco, scheda della lettera, testo della risposta, registro dell\'incarico', elC.ok && elC.incarico.soloLettura === true && elC.schede.some(x => x.id === tk1.id) && (await chiama('carla@studio.it', { azione: 'dettaglio', id: tk1.id })).ok === true
        && (await chiama('carla@studio.it', { azione: 'leggi', id: tk1.id, chiave: chTk })).testo === 'Confermiamo il saldo indicato.' && (await chiama('carla@studio.it', { azione: 'registro', incaricoId: 'inc-lomb' })).ok === true);
    const noC = async corpo => { const r = await chiama('carla@studio.it', corpo); return r.http === 403 && /sola visualizzazione/.test(r.msg || ''); };
    const primaTerr = JSON.stringify(await scheda(tk1.id)), regTerr = registro().length;
    verifica('ma non modifica niente: nuove lettere, bozza, solleciti, annullamento, risposta a mano, reinvio', (await noC({ azione: 'crea', incaricoId: 'inc-lomb', destinatario: 'X', pec: 'x@pec.it', categoria: 'altro', bilancio: '2026-12-31', scadenza: C.aggiungiGiorni(C.giornoRoma(), 5), allegatoNome: 'x.pdf', allegatoDimensione: 100 }))
        && (await noC({ azione: 'bozza-salva', incaricoId: 'inc-lomb', ambito: 'obbligatorie', base: 0, bozza: { righe: [{ id: 'r1', categoria: 'banca', nome: 'B', pec: 'b@pec.it' }] } }))
        && (await noC({ azione: 'bozza-leggi', incaricoId: 'inc-lomb', ambito: 'obbligatorie' }))
        && (await noC({ azione: 'solleciti', id: tk1.id, sollecito1: null, sollecito2: null })) && (await noC({ azione: 'annulla', id: tk1.id }))
        && (await noC({ azione: 'risposta-manuale', id: tk1.id, nota: 'x' })) && (await noC({ azione: 'reinvia', id: tk1.id, pec: 'y@pec.it' }))
        && (await noC({ azione: 'magazzino-salva', incaricoId: 'inc-lomb', esercizio: 2026, modifica: { cosa: 'passo', n: 1, stato: 'fatto' } }))
        && (await noC({ azione: 'magazzino-sollecito', incaricoId: 'inc-lomb', esercizio: 2026, richieste: ['planimetrie'] }))
        && JSON.stringify(await scheda(tk1.id)) === primaTerr && registro().length === regTerr);
    verifica('fuori dal territorio non entra: ne\' l\'elenco, ne\' la lettera, ne\' il registro, ne\' la check list di magazzino', (await chiama('carla@studio.it', { azione: 'elenco', incaricoId: 'inc-beta' })).http === 403 && (await chiama('carla@studio.it', { azione: 'dettaglio', id: tk2.id })).http === 403
        && (await chiama('carla@studio.it', { azione: 'registro', incaricoId: 'inc-beta' })).http === 403 && (await chiama('carla@studio.it', { azione: 'magazzino-incarico', incaricoId: 'inc-beta' })).http === 403
        && (await chiama('carla@studio.it', { azione: 'elenco', incaricoId: 'inc-prop' })).http === 403);
    verifica('non e\' "chi vede tutto": non associate, errori, registro generale e cancellazioni restano ad amministratore e supervisori', (await chiama('carla@studio.it', { azione: 'non-associate' })).http === 403 && (await chiama('carla@studio.it', { azione: 'errori' })).http === 403
        && (await chiama('carla@studio.it', { azione: 'registro' })).http === 403 && (await chiama('carla@studio.it', { azione: 'magazzino-registro' })).http === 403 && (await chiama('carla@studio.it', { azione: 'cancella-lettera', id: tk1.id, conferma: true })).http === 403 && (await chiama('carla@studio.it', { azione: 'riprova-invii' })).http === 403);
    const suaC = await nuova('carla@studio.it', 'inc-lazio', { destinatario: 'Lettera del Coordinatore', pec: 'sua.coord@pec.it', categoria: 'altro' });
    verifica('sull\'incarico di un\'altra regione in cui e\' nel team lavora come gli altri', suaC.ok === true && (await scheda(suaC.id)).stato === 'coda' && (await chiama('carla@studio.it', { azione: 'annulla', id: suaC.id })).ok === true, suaC);
    const mgC = await chiama('carla@studio.it', { azione: 'magazzino-stato' }), mgIncC = await chiama('carla@studio.it', { azione: 'magazzino-incarico', incaricoId: 'inc-lomb' });
    verifica('la verifica di magazzino segue la stessa regola: stessi incarichi, quelli del territorio da leggere', mgC.ok && idDi(mgC) === idDi(stC) && mgC.incarichi.find(i => i.id === 'inc-lomb').soloLettura === true && mgC.incarichi.find(i => i.id === 'inc-lomb').territorio === true
        && mgC.profilo.territorio.vede === true && mgIncC.ok && mgIncC.incarico.soloLettura === true && (await chiama('carla@studio.it', { azione: 'magazzino-registro', incaricoId: 'inc-lomb' })).ok === true, [idDi(mgC), mgIncC.http]);
    const stD = await chiama('dino@studio.it', { azione: 'stato' });
    verifica('lo stesso per il vice coordinatore, con le sue regioni; in piu\' l\'incarico in cui e\' scritto come coordinatore', stD.ok && idDi(stD) === 'inc-cit,inc-lomb,inc-mista' && stD.incarichi.every(i => i.soloLettura === true && i.territorio === true)
        && stD.profilo.territorio.vede === true && stD.profilo.territorio.vice === true && stD.profilo.territorio.regioni.join() === 'Lombardia', [idDi(stD), stD.profilo.territorio]);
    const stI = await chiama('ivo@studio.it', { azione: 'stato' });
    verifica('la spunta sulla scheda non basta: chi non entra con il ruolo di coordinatore vede solo i suoi incarichi', stI.ok && stI.incarichi.length === 0 && stI.profilo.territorio.vede === false && (await chiama('ivo@studio.it', { azione: 'elenco', incaricoId: 'inc-lomb' })).http === 403, [idDi(stI), stI.profilo.territorio]);
    const stL = await chiama('lia@studio.it', { azione: 'stato' }), stS = await chiama('senza.scheda@studio.it', { azione: 'stato' });
    verifica('senza regioni spuntate, o senza scheda, il territorio e\' vuoto (nemmeno gli incarichi senza regione)', stL.ok && stL.incarichi.length === 0 && stL.profilo.territorio.vede === true && stL.profilo.territorio.regioni.length === 0
        && stS.ok && stS.incarichi.length === 0 && stS.profilo.territorio.regioni.length === 0 && (await chiama('lia@studio.it', { azione: 'elenco', incaricoId: 'inc-alfa' })).http === 403, [idDi(stL), idDi(stS)]);
    const stAiuto = await chiama('aiuto@studio.it', { azione: 'stato' });
    verifica('il collaboratore di un coordinatore vede quello che vede lui, e come lui non modifica il territorio', stAiuto.ok && idDi(stAiuto) === idDi(stC) && stAiuto.incarichi.find(i => i.id === 'inc-lomb').soloLettura === true
        && (await chiama('aiuto@studio.it', { azione: 'annulla', id: tk1.id })).http === 403);
    const stAdT = await chiama(AD, { azione: 'stato' }), incAdT = id => stAdT.incarichi.find(i => i.id === id);
    verifica('per l\'amministratore che coordina una regione il territorio e\' solo un modo di leggere l\'elenco: vede tutto e lavora ovunque', stAdT.incarichi.every(i => i.soloLettura === false) && incAdT('inc-lomb').territorio === true && !incAdT('inc-beta').territorio
        && stAdT.profilo.territorio.vede === false && stAdT.profilo.vedeTutto === true, stAdT.profilo);
    const stMT = await chiama('marta@studio.it', { azione: 'stato' });
    verifica('per chi non coordina niente non cambia nulla', stMT.profilo.territorio === null && idDi(stMT) === 'inc-alfa' && stMT.incarichi.every(i => !i.territorio));
    /* La regola e' UNA per tutte le procedure per incarico, anche quelle che verranno: il servizio manda
       all'area riservata sempre lo stesso profilo (profiloBreve) e a video l'elenco diviso per ruolo lo
       disegna una funzione sola (procDivisione). Se qualcuno ne riscrive un pezzo a parte, qui si vede. */
    const leggiSorgente = f => require('fs').readFileSync(require('path').join(__dirname, f), 'utf8');
    const sorgApi = leggiSorgente('../api/circolarizzazioni.js'), sorgApp = leggiSorgente('../../area-riservata/app.js');
    verifica('una regola sola per tutte le procedure: stesso profilo dal servizio, un solo elenco per ruolo a video', !/profilo:\s*\{/.test(sorgApi) && (sorgApi.match(/profilo: DATI\.profiloBreve\(prof\)/g) || []).length >= 2
        && (sorgApp.match(/pc-gruppo-ruolo/g) || []).length === 1 && (sorgApp.match(/procDivisione\(base, p, \{/g) || []).length >= 2 && !/prof\.incarichi\.push|prof\.incarichi\s*=/.test(sorgApi),
        [(sorgApi.match(/profilo: DATI\.profiloBreve\(prof\)/g) || []).length, (sorgApp.match(/pc-gruppo-ruolo/g) || []).length, (sorgApp.match(/procDivisione\(base, p, \{/g) || []).length]);
    await chiama(AD, { azione: 'cancella-lettera', id: tk1.id, conferma: true });
    await chiama(AD, { azione: 'cancella-lettera', id: tk2.id, conferma: true });
    await chiama(AD, { azione: 'cancella-lettera', id: suaC.id, conferma: true });
    dati.set('archivio/persone', { json: JSON.stringify(personeOra) });
    dati.set('archivio/incarichi', { json: JSON.stringify(incarichiOra) });
    F.autorizzaIncarichi();     // le PEC partono solo con l'autorizzazione verificata
    verifica('le pause crescono: dieci minuti, venti, quaranta, poi un\'ora', [1, 2, 3, 4, 9].map(n => GIRO._interni.pausaDopo(n) / MIN).join() === '10,20,40,60,60');
    await chiama('a.missori@emvas.tax', { azione: 'errore-risolvi', ids: (await chiama('a.missori@emvas.tax', { azione: 'errori' })).aperti.map(x => x.id) });

    // ---------- 13. pulizie ----------
    const bozza = await chiama('anna@studio.it', { azione: 'crea', incaricoId: 'inc-beta', destinatario: 'Mai finita', pec: 'mai@pec.it', categoria: 'altro', bilancio: '2026-12-31', scadenza: C.aggiungiGiorni(C.giornoRoma(), 5), allegatoNome: 'x.pdf', allegatoDimensione: 5000 });
    verifica('una bozza non compare in elenco', bozza.ok && !(await chiama('anna@studio.it', { azione: 'elenco', incaricoId: 'inc-beta' })).schede.some(x => x.id === bozza.id));
    avanti(2 * GIORNO);
    await DATI.pulizia(db, Date.now(), 20);
    verifica('la bozza rimasta a meta\' viene tolta', (await scheda(bozza.id)) === null);
    verifica('una bozza di nuove lettere ferma da due giorni resta', (await BOZZE.pulizia(db, Date.now(), 20)) === 0 && chiaviBozze().length === 1);
    avanti(40 * GIORNO);
    await DATI.pulizia(db, Date.now(), 50);
    verifica('ferma da piu\' di trenta giorni, si toglie', (await BOZZE.pulizia(db, Date.now(), 20)) === 1 && chiaviBozze().length === 0);
    s = await scheda(b1.id);
    verifica('dopo un mese il PDF e\' ancora sul portale', s && !s.allegato.tolto && [...dati.keys()].some(k => k.indexOf('circInvii/' + b1.id + '/') === 0));
    alle('2028-01-12T10:00:00+01:00');       // la lettera di BETA era stata preparata l'11 gennaio 2027
    await DATI.pulizia(db, Date.now(), 50);
    s = await scheda(b1.id);
    verifica('a 365 giorni dalla preparazione il PDF si toglie, la scheda resta', s && s.allegato.tolto > 0 && s.stato === 'risposta' && s.risposte.length === 1 && ![...dati.keys()].some(k => k.indexOf('circInvii/' + b1.id + '/') === 0));
    s = await scheda(c1.id);
    verifica('una lettera preparata dopo (1 febbraio) il suo PDF lo ha ancora', s && !s.allegato.tolto);
    verifica('il giro programmato a riposo non spedisce e non prende il lucchetto', (await chiama('x', {}, 'GET', { authorization: 'Bearer cron' })).invii.esito === 'niente da spedire');
    // le pulizie del giro tolgono dei dati: quando tolgono qualcosa resta scritto nel registro, a nome del servizio
    await chiama('luca@studio.it', { azione: 'bozza-salva', incaricoId: 'inc-beta', ambito: 'obbligatorie', base: 0, bozza: { righe: [{ id: 'z1', categoria: 'banca', nome: 'Banca dimenticata', pec: 'dim@pec.it' }] } });
    const primaPulizie = registro('pulizie').length;
    avanti(31 * GIORNO);
    const giroPulizie = await chiama('x', {}, 'GET', { authorization: 'Bearer cron' });
    verifica('pulizie automatiche: nel registro, a nome del servizio', giroPulizie.bozzeTolte === 1 && registro('pulizie').length === primaPulizie + 1 && registro('pulizie').slice(-1)[0].da === 'servizio' && /1 bozza ferma/.test(registro('pulizie').slice(-1)[0].dettaglio), [giroPulizie.bozzeTolte, registro('pulizie').length]);

    // ---------- 14. le email: ogni ricevuta a chi ha inviato, le PEC da associare alla casella dello studio ----------
    {   // in un blocco suo: i nomi delle lettere di prova non si pestano con quelli delle sezioni di prima
    const AVVISI = require('../lib/circ-avvisi');
    const ERR = require('../lib/circ-errori');
    await cronGiro();                                   // quello che era in coda parte adesso: da qui si conta da capo
    await chiama(AD, { azione: 'errore-risolvi', ids: (await chiama(AD, { azione: 'errori' })).aperti.map(x => x.id) });
    let n0 = notizie.length;
    const aLuca = () => notizie.slice(n0).filter(m => m.to === 'luca@studio.it');
    const senzaSolleciti = { categoria: 'fornitore', sollecito1: null, sollecito2: null };
    const gonfia = (m, kb) => { m.sorgente = Buffer.concat([m.sorgente, Buffer.alloc(kb * 1024, 66)]); m.size = m.sorgente.length; return m; };
    const letta = async () => { await LETTORE.giro(db, { forza: true }); };
    const r1 = await nuova('luca@studio.it', 'inc-beta', { destinatario: 'Fornitore Uno S.r.l.', pec: 'ric1@pec.it', categoria: 'fornitore', sollecito2: null });
    await GIRO.giro(db, {});
    const mUno = posta[posta.length - 1];
    const ricAcc = ricevuta('accettazione', rifDi(mUno));
    await letta(); await cronGiro();
    let nl = aLuca();
    verifica('la ricevuta di accettazione arriva subito a chi ha inviato, da sola, con il suo file', r1.ok && nl.length === 1 && nl[0].subject === 'Circolarizzazioni PEC: ricevuta di accettazione: Fornitore Uno S.r.l. (BETA TESSILE SPA)'
        && nl[0].attachments.length === 1 && /^Ricevuta di accettazione - RVL-[A-Z0-9]{6} - Fornitore Uno S\.r\.l\.eml$/.test(nl[0].attachments[0].filename) && nl[0].attachments[0].content.equals(ricAcc.sorgente)
        && nl[0].attachments[0].contentType === 'application/octet-stream' && nl[0].text.indexOf('PEC NON ARRIVATE') < 0, nl.map(m => [m.subject, (m.attachments || []).map(f => f.filename)]));
    verifica('una ricevuta sola: l\'email ne parla al singolare, e dice di salvarla nelle carte', /La ricevuta è allegata a questa email/.test(nl[0].text) && /Salvala nelle carte di lavoro/.test(nl[0].html) && /Una ricevuta</.test(nl[0].html));
    const ricCons = ricevuta('avvenuta-consegna', rifDi(mUno), { consegna: 'ric1@pec.it' });
    await letta(); await cronGiro();
    nl = aLuca();
    verifica('poi quella di consegna, quando arriva', nl.length === 2 && /ricevuta di consegna: Fornitore Uno/.test(nl[1].subject) && nl[1].attachments.length === 1 && nl[1].attachments[0].content.equals(ricCons.sorgente) && /^Ricevuta di consegna - /.test(nl[1].attachments[0].filename), nl.map(m => m.subject));
    ricevuta('avvenuta-consegna', rifDi(mUno), { consegna: 'ric1@pec.it' });      // il gestore la rimanda: non dice niente di nuovo
    await letta(); await cronGiro();
    verifica('la stessa ricevuta arrivata due volte non fa una seconda email', aLuca().length === 2 && ![...dati.keys()].some(k => /^circAvvisi\//.test(k)));
    const nErr = avvisi.length;
    const r2 = await nuova('luca@studio.it', 'inc-beta', Object.assign({ destinatario: 'Fornitore Due', pec: 'ric2@pec.it' }, senzaSolleciti));
    await GIRO.giro(db, {});
    const ricNo = ricevuta('non-accettazione', rifDi(posta[posta.length - 1]), { errore: 'altro', erroreEsteso: 'destinatario non valido' });
    await letta(); await cronGiro();
    nl = aLuca();
    verifica('una PEC NON accettata: lo sa chi ha inviato, con l\'avviso del gestore allegato', r2.ok && nl.length === 3 && nl[2].subject === 'Circolarizzazioni PEC: la PEC non è stata accettata dal gestore: Fornitore Due (BETA TESSILE SPA)'
        && nl[2].text.indexOf('PEC NON ARRIVATE') > 0 && nl[2].text.indexOf('Correggi la PEC e reinvia') > 0 && nl[2].attachments.length === 1 && /^Avviso di non accettazione - RVL-[A-Z0-9]{6} - Fornitore Due\.eml$/.test(nl[2].attachments[0].filename) && nl[2].attachments[0].content.equals(ricNo.sorgente), nl.slice(2).map(m => [m.subject, m.text]));
    verifica('e lo stesso guaio, come errore del portale, arriva alla casella dello studio', avvisi.length === nErr + 1 && avvisi[nErr].to.indexOf(STUDIO) === 0 && /PEC non accettata dal gestore/.test(avvisi[nErr].subject) && !(avvisi[nErr].attachments || []).length, avvisi.slice(nErr).map(m => [m.to, m.subject]));
    const r3 = await nuova('luca@studio.it', 'inc-beta', Object.assign({ destinatario: 'Fornitore Tre', pec: 'ric3@pec.it' }, senzaSolleciti));
    await GIRO.giro(db, {});
    const mTre = posta[posta.length - 1];
    ricevuta('accettazione', rifDi(mTre));
    ricevuta('preavviso-errore-consegna', rifDi(mTre), { errore: 'altro', erroreEsteso: 'casella piena, nuovo tentativo in corso' });
    await letta(); await cronGiro();
    nl = aLuca();
    verifica('due ricevute della stessa lettera in una email sola; il preavviso (non definitivo) e\' una ricevuta, non una PEC non arrivata', r3.ok && nl.length === 4 && nl[3].subject === 'Circolarizzazioni PEC: 2 ricevute delle tue lettere' && nl[3].attachments.length === 2
        && /Preavviso di mancata consegna, [^\n]* - casella piena, nuovo tentativo in corso \[In allegato: Preavviso di mancata consegna - /.test(nl[3].text) && nl[3].text.indexOf('PEC NON ARRIVATE') < 0, nl.slice(3).map(m => [m.subject, m.text]));
    // le ricevute dei solleciti: stesso giro, e il nome dice che sono del sollecito
    avanti(12 * GIORNO);
    await GIRO.giro(db, {});
    const mSoll = posta[posta.length - 1];
    ricevuta('accettazione', rifDi(mSoll));
    await letta(); await cronGiro();
    nl = aLuca();
    verifica('anche le ricevute dei solleciti arrivano, e si riconoscono', (await scheda(r1.id)).passi.sollecito1.stato === 'inviato' && nl.length === 5 && /ricevuta di accettazione \(primo sollecito\): Fornitore Uno/.test(nl[4].subject)
        && /^Ricevuta di accettazione \(primo sollecito\) - RVL-/.test(nl[4].attachments[0].filename), nl.slice(4).map(m => [m.subject, (m.attachments || []).map(f => f.filename)]));
    verifica('ognuno riceve solo le ricevute delle sue lettere, una persona per email', notizie.slice(n0).every(m => m.to === 'luca@studio.it'));

    // i file pesano: piu' email invece di una troppo grossa, e senza file quello che non ci sta proprio
    process.env.CIRC_EMAIL_ALLEGATI_MB = '1';
    const pesanti = [];
    for (const [nome, kb] of [['Peso A', 600], ['Peso B', 600], ['Peso C', 600], ['Peso D', 1500]]) {
        const l = await nuova('luca@studio.it', 'inc-beta', Object.assign({ destinatario: nome, pec: nome.toLowerCase().replace(' ', '') + '@pec.it' }, senzaSolleciti));
        await GIRO.giro(db, {});
        pesanti.push(gonfia(ricevuta('accettazione', rifDi(posta[posta.length - 1])), kb));
        verifica('lettera ' + nome + ' preparata', l.ok);
    }
    n0 = notizie.length;
    await letta();
    const giroPesi = await cronGiro();
    nl = aLuca();
    verifica('quattro ricevute pesanti, con il tetto a 1 MB per email: tre email, ognuna con un file', giroPesi.avvisiUtenti.inviate === 3 && giroPesi.avvisiUtenti.allegati === 3 && nl.length === 3
        && nl.every(m => m.attachments.length === 1 && m.attachments[0].content.length <= 1024 * 1024) && pesanti.slice(0, 3).every(p => nl.some(m => m.attachments[0].content.equals(p.sorgente))), [giroPesi.avvisiUtenti, nl.map(m => [m.subject, m.attachments.map(f => f.content.length)])]);
    verifica('la ricevuta che da sola supera il tetto arriva lo stesso, senza file, e dice dove prenderla', nl.filter(m => /Peso D[^\n]*\[Il file è troppo pesante per l'email: scaricalo dall'area riservata\.\]/.test(m.text)).length === 1 && ![...dati.keys()].some(k => /^circAvvisi\//.test(k)), nl.map(m => m.text.split('RICEVUTE')[1]));
    delete process.env.CIRC_EMAIL_ALLEGATI_MB;
    verifica('il tetto di base e\' 10 MB, e un valore senza senso non lo cambia', AVVISI._interni.tettoByte() === 10 * 1024 * 1024 && (process.env.CIRC_EMAIL_ALLEGATI_MB = '900', AVVISI._interni.tettoByte()) === 10 * 1024 * 1024 && delete process.env.CIRC_EMAIL_ALLEGATI_MB);

    // la casella PEC non risponde proprio quando si va a prendere il file: si aspetta, poi parte senza
    const r4 = await nuova('luca@studio.it', 'inc-beta', Object.assign({ destinatario: 'Fornitore Quattro', pec: 'ric4@pec.it' }, senzaSolleciti));
    await GIRO.giro(db, {});
    const mQuattro = posta[posta.length - 1];
    ricevuta('accettazione', rifDi(mQuattro));
    risposta({ da: 'ric4@pec.it', oggetto: 'Riscontro', inRisposta: 'opec-' + rifDi(mQuattro) });
    await letta();
    n0 = notizie.length;
    const rotta = async () => ({ sorgente: async () => ({ ok: false, perche: 'guasto' }), chiudi: async () => { } });
    let sp = await AVVISI.spedisci(db, { sessione: rotta });
    nl = aLuca();
    verifica('casella PEC che non risponde: la risposta arrivata parte lo stesso, la ricevuta aspetta il suo file', r4.ok && sp.inviate === 1 && sp.rimandate === 1 && nl.length === 1 && /risposta di Fornitore Quattro/.test(nl[0].subject) && !nl[0].attachments.length
        && [...dati.keys()].filter(k => /^circAvvisi\//.test(k)).length === 1, [sp, nl.map(m => m.subject)]);
    sp = await AVVISI.spedisci(db, { sessione: async () => { throw new Error('casella giu\''); } });
    verifica('anche se la casella non si apre affatto', sp.inviate === 0 && sp.rimandate === 1 && aLuca().length === 1);
    avanti(31 * MIN);
    sp = await AVVISI.spedisci(db, { sessione: rotta });
    nl = aLuca();
    verifica('dopo mezz\'ora non si aspetta piu\': la ricevuta parte senza file, e dice dove scaricarlo', sp.inviate === 1 && sp.rimandate === 0 && nl.length === 2 && /ricevuta di accettazione: Fornitore Quattro/.test(nl[1].subject) && !nl[1].attachments.length
        && /\[Il file non è allegato: scaricalo dall'area riservata\.\]/.test(nl[1].text) && nl[1].text.indexOf('allegate a questa email') < 0, [sp, nl.slice(1).map(m => m.text)]);

    // il server di posta respinge l'email perche' pesa troppo: dopo tre volte parte senza file. Un guasto qualunque invece non conta
    const r5 = await nuova('luca@studio.it', 'inc-beta', Object.assign({ destinatario: 'Fornitore Cinque', pec: 'ric5@pec.it' }, senzaSolleciti));
    await GIRO.giro(db, {});
    const ricCinque = ricevuta('accettazione', rifDi(posta[posta.length - 1]));
    await letta();
    n0 = notizie.length;
    F.stato.rifiutaAvvisi = true;
    for (let i = 0; i < 4; i++) await cronGiro();
    F.stato.rifiutaAvvisi = false;
    F.stato.rifiutaPosta = m => ((m.attachments || []).length ? Object.assign(new Error('Message failed'), { response: '552 5.3.4 Message size exceeds fixed maximum message size' }) : null);
    const giriNo = [];
    for (let i = 0; i < 3; i++) giriNo.push((await cronGiro()).avvisiUtenti);
    verifica('email respinta per il peso: tre tentativi con il file', r5.ok && giriNo.every(g => g.ok === false && g.inviate === 0) && aLuca().length === 0 && [...dati.keys()].filter(k => /^circAvvisi\//.test(k)).map(k => dati.get(k).provato).join() === '3', giriNo);
    await cronGiro();
    nl = aLuca();
    verifica('poi la notizia parte senza il file', nl.length === 1 && /ricevuta di accettazione: Fornitore Cinque/.test(nl[0].subject) && !nl[0].attachments.length && /troppo pesante per l'email/.test(nl[0].text), nl.map(m => [m.subject, m.text]));
    F.stato.rifiutaPosta = null;
    const r6 = await nuova('luca@studio.it', 'inc-beta', Object.assign({ destinatario: 'Fornitore Sei', pec: 'ric6@pec.it' }, senzaSolleciti));
    await GIRO.giro(db, {});
    const ricSei = ricevuta('accettazione', rifDi(posta[posta.length - 1]));
    await letta();
    n0 = notizie.length;
    F.stato.rifiutaAvvisi = true;
    for (let i = 0; i < 5; i++) await cronGiro();
    F.stato.rifiutaAvvisi = false;
    sp = await AVVISI.spedisci(db, { scadenza: Date.now() - 1, sessione: LETTORE.sessione });
    verifica('finito il tempo del giro non si comincia un\'altra email: resta in coda', sp.inviate === 0 && sp.restanti === true && aLuca().length === 0);
    await cronGiro();
    nl = aLuca();
    verifica('la posta ordinaria ferma per cinque giri non fa perdere il file: quando riparte, la ricevuta arriva con l\'allegato', r6.ok && nl.length === 1 && nl[0].attachments.length === 1 && nl[0].attachments[0].content.equals(ricSei.sorgente) && ricCinque.sorgente.length > 0, nl.map(m => [m.subject, m.attachments.length]));

    // le PEC che il portale non sa di chi sono: alla casella dello studio, con il messaggio allegato
    const d1 = await nuova('luca@studio.it', 'inc-beta', Object.assign({ destinatario: 'Doppia Uno', pec: 'doppia@pec.it' }, senzaSolleciti));
    // la stessa PEC per due società diverse: da sola non basta a dire di quale lettera sia la risposta
    const d2 = await nuova('luca@studio.it', 'inc-alfa', Object.assign({ destinatario: 'Doppia Due', pec: 'doppia@pec.it' }, senzaSolleciti));
    await GIRO.giro(db, {});
    await cronGiro();
    const a0 = associare.length;
    n0 = notizie.length;
    const naUno = risposta({ da: 'doppia@pec.it', oggetto: 'Riscontro alla Vostra richiesta' });
    const naDue = risposta({ da: 'mai.sentito@esempio.it', oggetto: 'Documenti in allegato', ordinaria: true });
    const giroNa = await cronGiro();
    const eNa = associare.slice(a0);
    verifica('due messaggi che il portale non sa associare: UNA email alla casella dello studio', d1.ok && d2.ok && giroNa.lettore.nonAssociate === 2 && giroNa.daAssociare.inviate === 1 && giroNa.daAssociare.messaggi === 2 && eNa.length === 1
        && eNa[0].to.indexOf(STUDIO) === 0 && eNa[0].to.indexOf('a.missori@emvas.tax') < 0 && eNa[0].subject === 'Circolarizzazioni PEC: 2 messaggi da associare', [giroNa.lettore, giroNa.daAssociare, eNa.map(m => [m.to, m.subject])]);
    verifica('con i due messaggi allegati, cosi\' come sono nella casella', eNa[0].attachments.length === 2 && eNa[0].attachments.some(f => f.content.equals(naUno.sorgente) && /^PEC da associare - doppia@pec\.it - \d\d-\d\d-\d{4} \d\d\.\d\d\.eml$/.test(f.filename))
        && eNa[0].attachments.some(f => f.content.equals(naDue.sorgente) && /^Messaggio da associare - mai\.sentito@esempio\.it - /.test(f.filename)), eNa[0].attachments.map(f => f.filename));
    verifica('dice da chi arrivano, le lettere a cui potrebbero riferirsi, e che finche\' non sono associati i solleciti partono', /da doppia@pec\.it \(PEC\) \| Riscontro alla Vostra richiesta/.test(eNa[0].text) && /Lettere a cui potrebbe riferirsi: (ALFA MECCANICA SRL|BETA TESSILE SPA) · Doppia (Uno|Due) · RVL-[A-Z0-9]{6}; (ALFA MECCANICA SRL|BETA TESSILE SPA) · Doppia (Uno|Due) · RVL-/.test(eNa[0].text)
        && /da mai\.sentito@esempio\.it \(posta ordinaria\)/.test(eNa[0].text) && /Nessuna lettera è stata inviata a questo indirizzo/.test(eNa[0].text) && /i solleciti di quella lettera partono lo stesso/.test(eNa[0].text) && /Risposte non associate/.test(eNa[0].html) && /Risposta firmata\.pdf/.test(eNa[0].text), eNa[0].text);
    verifica('a chi ha inviato le lettere non arriva niente: non si sa di chi sia', notizie.length === n0);
    await cronGiro();
    verifica('per lo stesso messaggio non parte un secondo avviso', associare.length === a0 + 1 && [...dati.keys()].filter(k => /^circMessaggi\//.test(k)).map(k => dati.get(k)).filter(m => m.stato === 'non-associato').every(m => m.avvisato > 0));
    // l'amministratore associa, poi ci ripensa e la rimette fra le non associate: lo sa gia', niente email
    const chiaveNa = (await chiama(AD, { azione: 'non-associate' })).messaggi.find(m => m.da === 'doppia@pec.it').chiave;
    verifica('associata a mano dalla scheda delle non associate', (await chiama(AD, { azione: 'associa', chiave: chiaveNa, id: d1.id })).ok);
    verifica('e rimessa fra le non associate', (await chiama(AD, { azione: 'risposta-dissocia', id: d1.id, chiave: chiaveNa })).ok && (await chiama(AD, { azione: 'non-associate' })).messaggi.some(m => m.chiave === chiaveNa));
    await cronGiro();
    verifica('una risposta rimessa a mano fra le non associate non fa partire l\'email', associare.length === a0 + 1);
    risposta({ da: 'un.altro@esempio.it', oggetto: 'Buongiorno', ordinaria: true });
    await cronGiro();
    verifica('un messaggio solo: l\'oggetto dice di chi e\', e il testo e\' al singolare', /Va associato alla sua lettera/.test((associare[a0 + 1] || {}).text || '') && /Il messaggio è allegato a questa email/.test((associare[a0 + 1] || {}).html || '') && associare.length === a0 + 2 && associare[a0 + 1].subject === 'Circolarizzazioni PEC: una posta ordinaria da associare, da un.altro@esempio.it' && associare[a0 + 1].attachments.length === 1, associare.slice(a0 + 1).map(m => m.subject));
    dati.set('circMessaggi/777_99999', { stato: 'non-associato', quando: Date.now() - 40 * GIORNO, uid: 99999, uidValidity: '777', da: 'vecchio@pec.it', oggetto: 'di quaranta giorni fa', certificata: true });
    await cronGiro();
    verifica('un messaggio non associato rimasto li\' da piu\' di trenta giorni non si segnala piu\'', associare.length === a0 + 2);
    dati.delete('circMessaggi/777_99999');
    // casella che non risponde: si aspetta mezz'ora anche qui
    risposta({ da: 'tardi@esempio.it', oggetto: 'Risposta', ordinaria: true });
    await letta();
    let spNa = await AVVISI.spedisciDaAssociare(db, { sessione: rotta });
    verifica('PEC da associare con la casella che non risponde: aspetta', spNa.inviate === 0 && spNa.rimandate === 1 && associare.length === a0 + 2, spNa);
    avanti(31 * MIN);
    spNa = await AVVISI.spedisciDaAssociare(db, { sessione: rotta });
    verifica('poi parte senza il file', spNa.inviate === 1 && associare.length === a0 + 3 && !associare[a0 + 2].attachments.length && /Il file non è allegato: scaricalo dall'area riservata/.test(associare[a0 + 2].text), spNa);

    // a chi: la casella dello studio, si cambia con una variabile; i supervisori restano una scelta dell'amministratore
    verifica('la casella di base e\' revilawlazio@revilaw.it', ERR.casellaAvvisi().join() === 'revilawlazio@revilaw.it' && ERR.CASELLA_STUDIO === STUDIO);
    process.env.CIRC_AVVISI_EMAIL = ' Altra@Studio.it; sbagliato, seconda@studio.it altra@studio.it';
    verifica('CIRC_AVVISI_EMAIL la cambia: piu\' indirizzi, senza doppioni, saltando quelli scritti male', ERR.casellaAvvisi().join() === 'altra@studio.it,seconda@studio.it' && (await ERR.destinatari(db)).lista.slice(0, 2).join() === 'altra@studio.it,seconda@studio.it');
    process.env.CIRC_AVVISI_EMAIL = 'niente di valido';
    verifica('un valore tutto sbagliato non lascia gli avvisi senza destinatario', ERR.casellaAvvisi().join() === STUDIO);
    delete process.env.CIRC_AVVISI_EMAIL;
    const stAvv = await chiama(AD, { azione: 'stato' });
    verifica('l\'amministratore vede nell\'area a chi arrivano gli avvisi; gli altri no', stAvv.avvisiErrori.destinatari[0] === STUDIO && stAvv.avvisiErrori.destinatari.indexOf('a.missori@emvas.tax') < 0 && (await chiama('luca@studio.it', { azione: 'stato' })).avvisiErrori === undefined);
    }

    console.log('\ncircolarizzazioni: ' + passate + ' verifiche passate' + (fallite ? ', ' + fallite + ' FALLITE' : ''));
    process.exit(fallite ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
