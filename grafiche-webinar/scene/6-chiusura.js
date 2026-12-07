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
        quando: 'Pizzutelli: «…sembra che stiamo parlando di problematiche del 2040 e del 2050…» (entra quattro secondi prima)',
        fai: function (S) {
            S.occhiello('Le informazioni non finanziarie');
            S.titolo('Non è una questione ~del 2040~,|ma *del mese prossimo*', { taglia: '' });
            S.passa(.8);
            S.schede([
                { icona: 'factory', titolo: 'Le grandi aziende della filiera', testo: 'Energia, farmaceutica: fanno già questo tipo di richieste ai fornitori' },
                { icona: 'leaf', titolo: 'Che cosa chiedono', testo: 'Ambiente, rapporto con il territorio, sicurezza sul lavoro, governance', colore: 'menta' },
                { icona: 'truck', titolo: 'A chi lo chiedono', testo: 'Anche al trasportatore, o a chi fa le manutenzioni negli impianti' }
            ], { passo: 1.6 });
        }
    });

    G.scena({
        id: 'vsme-pochi-dati-rigorosi', cap: 6, chi: 'N', rif: 'Domanda 30',
        nome: 'Un dato ESG verificabile: oggi un vantaggio, domani un requisito',
        quando: 'Napolitano: «…il consiglio e il compito del revisore è quello di fare in modo che l’informativa che viene data sia coerente…»',
        durata: 14,
        fai: function (S) {
            S.fondo = 'centro';
            S.centro();
            S.occhiello('I questionari ESG · Il punto di vista del revisore');
            S.titolo('Un’informativa *coerente con i dati aziendali*', { taglia: 'm' });
            S.passa(6.5);
            S.spazio(44);
            S.citazione('Oggi un dato ESG verificabile è *un vantaggio*.|Domani, probabilmente, *un requisito*.', { virgolette: false, taglia: 'm' });
        }
    });

    G.scena({
        id: 'assetti-quando-le-cose-vanno-bene', cap: 6, chi: 'P', rif: 'Domanda 31',
        nome: 'La grande sfida: un sistema di bilanci preventivi',
        quando: 'Pizzutelli: «Io direi che la grande sfida dei prossimi anni è la costruzione di un sistema di bilanci preventivi…»',
        fai: function (S) {
            S.fondo = 'centro';
            S.centro();
            S.occhiello('La grande sfida dei prossimi anni');
            S.citazione('Costruire *un sistema di bilanci preventivi*,|per la liquidità e per le scelte di gestione.', { virgolette: false });
            S.sotto('Per fare scelte consapevoli e intercettare per tempo|^i primi indizi di difficoltà^.', { classe: 'mt3' });
        }
    });

    G.scena({
        id: 'tre-azioni-per-i-prossimi-sei-mesi', cap: 6, chi: 'N', rif: 'Domanda 31',
        nome: 'Tre azioni per i prossimi sei mesi',
        quando: 'Napolitano: «Mi aggancio alla tua per dire che, da un punto di vista del revisore, oggi è l’approvazione del bilancio… la nuova sfida.» (entra cinque secondi prima)',
        fai: function (S) {
            S.occhiello('Nei prossimi sei mesi');
            S.titolo('Tre azioni per essere *più solidi e più credibili*', { taglia: 's' });
            S.schede([
                { icona: 'blocks', etichetta: 'La prima', titolo: 'Costruire gli assetti', testo: 'E un sistema di bilanci preventivi, per la liquidità e per il business' },
                { icona: 'calendar-check', etichetta: 'La seconda', titolo: 'Approvare il bilancio prima', testo: 'Nei quattro mesi: pronto ad aprile, non a ottobre o novembre' },
                { icona: 'badge-check', etichetta: 'La terza', titolo: 'Farlo verificare', testo: 'La revisione è il bollino che lo rende spendibile verso i terzi', colore: 'menta' }
            ], { passo: 5 });
        }
    });

    G.scena({
        id: 'il-compito-per-questa-settimana', cap: 6, chi: 'N', rif: 'Domanda 31',
        nome: 'Il compito per questa settimana: i tre parametri dell’art. 2477',
        quando: 'Napolitano: «E un compito per questa settimana: controllare i tre parametri dell’articolo 2477 sugli ultimi due bilanci.»',
        nota: 'Non usata: nella registrazione questo passaggio non c’è.',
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
