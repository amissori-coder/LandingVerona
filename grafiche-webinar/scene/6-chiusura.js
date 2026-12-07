/* Capitolo 6 · Chiusura operativa (domande 29-31). */
(function (G) {
    'use strict';

    G.scena({
        id: 'capitolo-6', cap: 6, chi: 'M', rif: 'Apertura del capitolo 6',
        nome: 'Capitolo 6 · Chiusura operativa',
        quando: 'Miele: «Chiudiamo con ciò che un imprenditore può portarsi a casa e iniziare a fare.»',
        durata: 8.5,
        fai: function (S) {
            S.capitolo(6, 'Chiusura|*operativa*', 'Che cosa portarsi a casa,|e da dove iniziare.');
        }
    });

    G.scena({
        id: 'un-errore-di-tempo', cap: 6, chi: 'N', rif: 'Domanda 29',
        nome: '«Non era un errore di calcolo. Era un errore di tempo.»',
        quando: 'Napolitano: «L’errore più costoso che ho visto non era un errore di calcolo. Era un errore di tempo.»',
        durata: 9.5,
        fai: function (S) {
            S.fondo = 'centro';
            S.centro();
            S.occhiello('L’errore più costoso che ho visto');
            S.citazione('Non era un errore di calcolo.|Era *un errore di tempo*.', { taglia: 'xl', virgolette: false });
        }
    });

    G.scena({
        id: 'due-bilanci-incompatibili', cap: 6, chi: 'N', rif: 'Domanda 29',
        nome: 'Il caso dell’impresa di costruzioni: due bilanci incompatibili',
        quando: 'Napolitano: «Un’impresa di costruzioni, bilanci in utile, buoni rapporti con tre banche.»',
        fai: function (S) {
            S.centro();
            S.occhiello('Un’impresa di costruzioni · Bilanci in utile, tre banche');
            S.titolo('Le perdite emergono *tutte insieme*', { taglia: 'm' });
            S.flusso([
                { icona: 'hard-hat', titolo: 'I lavori in corso', testo: 'Valutati con i margini previsti all’avvio, mai aggiornati' },
                { icona: 'construction', titolo: 'Due cantieri vanno male', testo: 'Varianti non riconosciute, costi cresciuti', colore: 'ambra' },
                { icona: 'trending-down', titolo: 'L’utile diventa perdita', testo: 'Una perdita rilevante, l’anno dopo', colore: 'corallo' },
                { icona: 'landmark', titolo: 'Le banche', testo: 'Riduzione dei fidi, richieste di rientro, garanzie personali', colore: 'corallo' }
            ], { larghezza: 340, passo: 1.7 });
            S.chiusa('Due bilanci incompatibili: le banche hanno smesso di fidarsi _di entrambi_.', { icona: 'copy', classe: 'p mt4' });
        }
    });

    G.scena({
        id: 'che-cosa-avrebbe-cambiato-le-cose', cap: 6, chi: 'N', rif: 'Domanda 29',
        nome: 'Che cosa avrebbe cambiato le cose',
        quando: 'Napolitano: «Cosa avrebbe cambiato le cose? Un budget di commessa aggiornato ogni trimestre…»',
        fai: function (S) {
            S.occhiello('Che cosa avrebbe cambiato le cose');
            S.titolo('Vedere il problema *un anno prima*', { taglia: 'm' });
            S.schede([
                { icona: 'calendar-range', colore: 'menta', titolo: 'Un budget di commessa', testo: 'Aggiornato ^ogni trimestre^: avrebbe mostrato il problema un anno prima' },
                { icona: 'scan-search', colore: 'menta', titolo: 'Una verifica indipendente', testo: 'Delle valutazioni, a fine esercizio' }
            ], { passo: 2 });
            S.chiusa('Con le perdite emerse per tempo, l’impresa avrebbe potuto _spiegarle e chiedere sostegno_.', { classe: 'p' });
        }
    });

    G.scena({
        id: 'esg-il-mese-prossimo', cap: 6, chi: 'P', rif: 'Domanda 30',
        nome: 'ESG: non è una questione del 2040, ma del mese prossimo',
        quando: 'Pizzutelli: «Pensiamo ad una azienda che è nella filiera di fornitura di una multinazionale, nel settore dell’energia o nel settore farmaceutico.»',
        fai: function (S) {
            S.occhiello('Le informazioni non finanziarie');
            S.titolo('Non è una questione ~del 2040~,|ma *del mese prossimo*', { taglia: '' });
            S.passa(.8);
            S.schede([
                { icona: 'factory', titolo: 'Le grandi aziende della filiera', testo: 'Chiedono già la rendicontazione non finanziaria' },
                { icona: 'leaf', titolo: 'Scelgono i fornitori', testo: 'Anche su ambiente, sociale e governance', colore: 'menta' },
                { icona: 'trending-down', titolo: 'Chi non presidia', testo: 'Perde occasioni, o vede ridimensionate le forniture', colore: 'corallo' }
            ], { passo: 1.6 });
        }
    });

    G.scena({
        id: 'vsme-pochi-dati-rigorosi', cap: 6, chi: 'N', rif: 'Domanda 30',
        nome: 'Lo standard VSME: pochi dati, raccolti con rigore',
        quando: 'Napolitano: «Per le PMI esiste ora un riferimento europeo volontario, lo standard VSME, raccomandato dalla Commissione europea nel 2025.»',
        fai: function (S) {
            S.occhiello('Standard VSME · Raccomandato dalla Commissione europea nel 2025');
            S.titolo('La strada *proporzionata*', { taglia: 'm' });
            S.confronto(
                { tipo: 'no', etichetta: 'Il rischio', icona: 'circle-x', titolo: 'Stime improvvisate', testo: 'Diverse da un questionario all’altro, per clienti e banche' },
                { tipo: 'si', etichetta: 'La strada', icona: 'circle-check', titolo: 'Pochi dati, sempre uguali', testo: 'Raccolti con lo stesso rigore dei dati contabili, e documentati' },
                { centro: 'arrow-right', classe: 'p', attesa: 2.4 }
            );
            S.chiusa('Oggi un dato ESG verificabile è un vantaggio; domani, probabilmente, _un requisito_.', { classe: 'p', icona: 'leaf' });
        }
    });

    G.scena({
        id: 'assetti-quando-le-cose-vanno-bene', cap: 6, chi: 'P', rif: 'Domanda 31',
        nome: 'Gli adeguati assetti si costruiscono quando le società vanno bene',
        quando: 'Pizzutelli: «…come dice la migliore giurisprudenza sull’argomento, bisogna costruire gli adeguati assetti quando le società vanno bene e non quando già sono in crisi…»',
        fai: function (S) {
            S.fondo = 'centro';
            S.centro();
            S.occhiello('Come dice la migliore giurisprudenza');
            S.citazione('Gli adeguati assetti si costruiscono|*quando le società vanno bene*,|non quando sono già in crisi.', { virgolette: false });
            S.sotto('Perché i primi indizi di difficoltà non sfuggano,|e non si reagisca ^quando è ormai troppo tardi^.', { classe: 'mt3' });
        }
    });

    G.scena({
        id: 'tre-azioni-per-i-prossimi-sei-mesi', cap: 6, chi: 'N', rif: 'Domanda 31',
        nome: 'Tre azioni per i prossimi sei mesi',
        quando: 'Napolitano: «Stefano ha indicato l’azione più importante… Io ne aggiungo due, sul bilancio.»',
        fai: function (S) {
            S.occhiello('Nei prossimi sei mesi');
            S.titolo('Tre azioni per essere *più solidi e più credibili*', { taglia: 's' });
            S.schede([
                { icona: 'blocks', etichetta: 'La prima', titolo: 'Costruire gli assetti', testo: 'Quando le cose vanno bene, non quando la crisi è già arrivata' },
                { icona: 'calendar-check', etichetta: 'La seconda', titolo: 'Chiudere il bilancio prima', testo: 'In primavera, con un rendiconto finanziario commentato e una nota integrativa che spiega' },
                { icona: 'badge-check', etichetta: 'La terza', titolo: 'Farlo verificare', testo: 'Per togliere alla banca la domanda: «posso fidarmi di questi numeri?»', colore: 'menta' }
            ], { passo: 2.4 });
        }
    });

    G.scena({
        id: 'il-compito-per-questa-settimana', cap: 6, chi: 'N', rif: 'Domanda 31',
        nome: 'Il compito per questa settimana: i tre parametri dell’art. 2477',
        quando: 'Napolitano: «E un compito per questa settimana: controllare i tre parametri dell’articolo 2477 sugli ultimi due bilanci.»',
        fai: function (S) {
            S.fondo = 'centro';
            S.centro();
            S.occhiello('Un compito per questa settimana');
            S.titolo('Controllare i tre parametri|*dell’articolo 2477*', { taglia: '' });
            S.sotto('Sugli ultimi due bilanci');
            S.pillole([
                { t: 'Attivo: 4 milioni', icona: 'circle-check' },
                { t: 'Ricavi: 4 milioni', icona: 'circle-check' },
                { t: 'Dipendenti: 20 in media', icona: 'circle-check' }
            ], { taglia: 'g', passo: .7, classe: 'mt3' });
            S.passa(.6);
            S.chiusa('Meglio scoprirlo da soli che da una lettera della _Camera di commercio_.', { classe: 'p mt3', icona: 'mail' });
        }
    });
})(window.NGBGrafiche);
