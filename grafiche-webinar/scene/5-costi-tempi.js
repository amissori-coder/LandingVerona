/* Capitolo 5 · Costi, impegno e tempi (domande 25-28). */
(function (G) {
    'use strict';

    // lo stesso quadrante del capitolo 3: l'arco che avanza e la lancetta che gira
    function quadrante(t, frazione, giri) {
        var tacche = '';
        for (var i = 0; i < 12; i++) {
            var a = i * 30 * Math.PI / 180, r0 = i % 3 ? 84 : 78;
            tacche += '<line class="tacca" x1="' + (110 + r0 * Math.sin(a)).toFixed(1) + '" y1="' + (110 - r0 * Math.cos(a)).toFixed(1) +
                '" x2="' + (110 + 92 * Math.sin(a)).toFixed(1) + '" y2="' + (110 - 92 * Math.cos(a)).toFixed(1) + '"/>';
        }
        var durata = giri > 1 ? 3.4 : 1.6;
        return '<svg viewBox="0 0 220 220"><circle class="quadrante" cx="110" cy="110" r="100"/>' + tacche +
            '<circle class="arco" pathLength="1" cx="110" cy="110" r="100" transform="rotate(-90 110 110)" style="--d:' + G.sec(t) + ';--t:' + durata + 's;--resta:' + (1 - frazione).toFixed(3) + '"/>' +
            '<line class="lancia" x1="110" y1="110" x2="110" y2="38" style="--d:' + G.sec(t) + ';--t:' + durata + 's;--giro:' + Math.round(360 * (giri || frazione)) + 'deg"/>' +
            '<circle class="perno" cx="110" cy="110" r="9"/></svg>';
    }

    G.scena({
        id: 'capitolo-5', cap: 5, chi: 'M', rif: 'Apertura del capitolo 5',
        nome: 'Capitolo 5 · Costi, impegno e tempi',
        quando: 'Miele: «A questo punto l’imprenditore ha tre domande molto pratiche: quanto impegno richiede, quali benefici può osservare e in quali tempi.»',
        durata: 8.5,
        fai: function (S) {
            S.capitolo(5, 'Costi, impegno|*e tempi*', 'Quanto impegno richiede, quali benefici porta,|e in quali tempi.');
        }
    });

    G.scena({
        id: 'il-costo-sono-le-ore', cap: 5, chi: 'N', rif: 'Domanda 25',
        nome: 'Il costo della revisione non si valuta a peso: si valuta in ore',
        quando: 'Napolitano: «Allora, il prezzo e il costo di una revisione non si valuta a peso, si valuta in termini orari.»',
        fai: function (S) {
            S.occhiello('Il costo della revisione');
            S.titolo('Non si valuta a peso: *si valuta in ore*', { taglia: 'm' });
            S.passa(4);
            S.equazione([
                { icona: 'boxes', t: 'Il magazzino', s: 'Più ore per le attività di inventario' },
                'plus',
                { icona: 'network', t: 'Le società correlate', s: 'Più tempo per verificare i rapporti' },
                'plus',
                { icona: 'users', t: 'Clienti e fornitori', s: 'Tante controparti, più attenzione' },
                'equal',
                { icona: 'clock', colore: 'ambra', etichetta: 'Il costo', t: 'Il monte ore' }
            ], { passo: .9 });
            S.chiusa('Un prezzo più basso non significa una revisione migliore: _semmai il contrario_.', { icona: 'circle-alert', classe: 'mt3 p' });
        }
    });

    G.scena({
        id: 'come-leggere-un-offerta', cap: 5, chi: 'N', rif: 'Domanda 25',
        nome: 'In un’offerta di revisione, guardare tre cose',
        quando: 'Napolitano: «Quando ricevete un’offerta, guardate tre cose…»',
        nota: 'Non usata: nella registrazione questo passaggio non c’è.',
        fai: function (S) {
            S.occhiello('Quando ricevete un’offerta');
            S.titolo('Guardate *tre cose*', { taglia: 'm' });
            S.schede([
                { icona: 'clock', titolo: 'Le ore', testo: 'E come sono distribuite tra professionisti esperti e collaboratori' },
                { icona: 'list-checks', titolo: 'Le attività incluse', testo: 'La presenza all’inventario, le verifiche periodiche, la lettera di suggerimenti' },
                { icona: 'calendar-range', titolo: 'Il calendario', testo: 'Due offerte con lo stesso prezzo possono contenere lavori molto diversi' }
            ], { passo: 1.6 });
            S.chiusa('Per legge, il compenso non dipende dall’esito del lavoro: un presidio di _indipendenza_.', { classe: 'p', icona: 'shield-check' });
        }
    });

    G.scena({
        id: 'benefici-misurabili', cap: 5, chi: 'N', rif: 'Domanda 25',
        nome: 'I benefici misurabili: diretti, organizzativi, sul credito',
        quando: 'Napolitano: «I benefici misurabili sono di tre tipi.»',
        nota: 'Non usata: nella registrazione questo passaggio non c’è.',
        fai: function (S) {
            S.occhiello('Che cosa si può misurare');
            S.titolo('I benefici sono *di tre tipi*', { taglia: 'm' });
            S.schede([
                { icona: 'target', etichetta: 'Diretti', titolo: 'Errori corretti prima del deposito', testo: 'Che altrimenti avrebbe trovato qualcun altro', colore: 'menta' },
                { icona: 'settings', etichetta: 'Organizzativi', titolo: 'Chiusure più rapide, processi più ordinati', testo: 'Le carenze segnalate nella lettera di suggerimenti, e poi risolte', colore: 'menta' },
                { icona: 'landmark', etichetta: 'Sul credito', titolo: 'Istruttorie più rapide', testo: 'Meno richieste di chiarimento, una base informativa per qualunque finanziatore', colore: 'menta' }
            ], { passo: 2 });
        }
    });

    G.scena({
        id: 'che-cosa-non-promettere', cap: 5, chi: 'N', rif: 'Domanda 25',
        nome: 'Che cosa non sarebbe corretto promettere',
        quando: 'Napolitano: «Cosa non sarebbe corretto promettere? Che la revisione faccia ottenere il finanziamento…»',
        nota: 'Non usata: nella registrazione questo passaggio non c’è.',
        fai: function (S) {
            S.colonne('minmax(0, 1.05fr) minmax(0, 1fr)', function (S) {
                S.occhiello('Non sarebbe corretto promettere');
                var v = ['Che la revisione faccia ottenere il finanziamento', 'Che riduca il tasso di un certo numero di punti', 'Che migliori la classe di rating'], t = S.t;
                S.html('<ul class="negati">' + v.map(function (x, i) {
                    return '<li class="a-sx" style="--d:' + G.sec(t + i * 1.3) + '">' + G.icona('x', t + i * 1.3 + .15) + '<span>' + x + '</span></li>';
                }).join('') + '</ul>');
                S.passa(4.4);
            }, function (S) {
                S.riquadro('Il credito dipende da', 'landmark', function (S) {
                    S.elenco(['I risultati dell’impresa', 'Il suo indebitamento', 'Le garanzie', 'Le politiche di ogni banca'], { fitto: true, icona: 'chevrons-right', passo: .6 });
                });
            });
        }
    });

    G.scena({
        id: 'li-rende-credibili', cap: 5, chi: 'N', rif: 'Domanda 25',
        nome: 'La revisione non cambia i numeri: li rende credibili',
        quando: 'Napolitano: «La revisione non cambia i numeri: li rende credibili.»',
        nota: 'Non usata: nella registrazione questo passaggio non c’è.',
        fai: function (S) {
            S.fondo = 'centro';
            S.centro();
            S.citazione('La revisione|non cambia i numeri:|*li rende credibili*.', { taglia: 'xl' });
            S.sotto('Se sono buoni, li valorizza.|Se non lo sono, li fa emergere ^in tempo per intervenire^.', { classe: 'mt3' });
        }
    });

    G.scena({
        id: 'tre-scelte-organizzative', cap: 5, chi: 'N', rif: 'Domanda 26',
        nome: 'Per gestire il lavoro aggiuntivo: tre scelte',
        quando: 'Napolitano: «Per gestirlo servono tre scelte. Un referente unico in amministrazione…»',
        fai: function (S) {
            S.occhiello('Il lavoro aggiuntivo c’è, e conviene dirlo');
            S.titolo('Per gestirlo servono *tre scelte*', { taglia: 'm' });
            S.schede([
                { icona: 'user-check', titolo: 'Un referente unico', testo: 'In amministrazione: conosce il calendario e coordina le richieste' },
                { icona: 'folder-open', titolo: 'Una cartella condivisa', testo: 'Con una struttura fissa, che si ripete ogni anno' },
                { icona: 'calendar-days', titolo: 'Un calendario concordato', testo: 'A inizio esercizio: verifiche intermedie, inventario, chiusura, bozza di bilancio' }
            ], { passo: 1.7 });
            S.chiusa('Al primo anno chiedete l’elenco completo dei documenti, _con le date_.', { icona: 'clipboard-list' });
        }
    });

    G.scena({
        id: 'una-scadenza-come-le-altre', cap: 5, chi: 'N', rif: 'Domanda 26',
        nome: 'La revisione diventa una scadenza come le altre',
        quando: 'Napolitano: «Quando queste tre cose funzionano, la revisione smette di essere un’interruzione e diventa una scadenza come le altre.»',
        fai: function (S) {
            S.centro();
            S.occhiello('Quando queste tre cose funzionano');
            S.titolo('Da interruzione|a *una scadenza come le altre*', { taglia: '' });
            S.pillole([
                { t: 'Riconciliazioni ogni mese', icona: 'repeat', colore: 'menta' },
                { t: 'Chiusure più rapide', icona: 'zap', colore: 'menta' },
                { t: 'Meno sorprese', icona: 'circle-check', colore: 'menta' }
            ], { taglia: 'g', passo: .7, classe: 'mt4' });
        }
    });

    G.scena({
        id: 'lo-stesso-lavoro-serve-due-volte', cap: 5, chi: 'P', rif: 'Domanda 26',
        nome: 'Adeguati assetti e revisione: lo stesso lavoro serve due volte',
        quando: 'Pizzutelli: «Ma buona parte del lavoro che il revisore deve fare… è lo stesso lavoro che deve fare l’azienda quando fa un’attività di autorevisione e di autocontrollo.»',
        fai: function (S) {
            S.fondo = 'sinistra';
            S.colonne('640px minmax(0, 1fr)', function (S) {
                var d = function (dt, altro) { return 'style="--d:' + S.at(dt) + (altro ? ';' + altro : '') + '"'; };
                S.html('<svg class="insiemi" viewBox="0 0 620 420">' +
                    '<circle class="cerchio a-sx" ' + d(.2, '--t:1.4s') + ' cx="215" cy="210" r="190"/>' +
                    '<circle class="cerchio b a-dx" ' + d(.5, '--t:1.4s') + ' cx="405" cy="210" r="190"/>' +
                    '<path class="lente a-zoom" ' + d(1.9) + ' d="M310 45.5 A190 190 0 0 1 310 374.5 A190 190 0 0 1 310 45.5 Z"/>' +
                    '<text class="a-appari" ' + d(1.2) + ' x="118" y="200" font-size="30">Adeguati</text><text class="a-appari" ' + d(1.2) + ' x="118" y="238" font-size="30">assetti</text>' +
                    '<text class="a-appari" ' + d(1.5) + ' x="502" y="220" font-size="30">Revisione</text>' +
                    '<text class="a-pop" style="--d:' + S.at(2.3) + ';transform-box:fill-box;transform-origin:50% 50%" x="310" y="234" font-size="72" font-weight="900">×2</text>' +
                    '</svg>');
            }, function (S) {
                S.ora(1);
                S.occhiello('Revisione e adeguati assetti');
                S.titolo('Lo stesso lavoro|*serve due volte*', { taglia: 'm' });
                S.passa(1.2);
                S.elenco(['Riconciliazioni bancarie', 'Separazione delle funzioni', 'Scadenzario dei debiti e dei crediti', 'Anzianità dei crediti'], { fitto: true, icona: 'check', colore: 'menta', passo: 2.2, classe: 'mt2' });
            });
        }
    });

    G.scena({
        id: 'fisco-e-banca', cap: 5, chi: 'N', rif: 'Domanda 27',
        nome: 'Pianificazione fiscale ed equilibrio finanziario',
        quando: 'Napolitano: «Molte agevolazioni lavorano fuori dal bilancio civilistico.»',
        fai: function (S) {
            S.occhiello('Pianificazione fiscale ed equilibrio finanziario');
            S.confronto(
                { tipo: 'si', etichetta: 'Fuori dal bilancio civilistico', icona: 'circle-check', titolo: 'Più efficiente, senza indebolirsi', voci: ['Maggiorazioni degli ammortamenti: variazioni in dichiarazione', 'Crediti d’imposta per investimenti: meno imposte, più cassa'] },
                { tipo: 'no', etichetta: 'Intervenendo sul bilancio', icona: 'triangle-alert', titolo: 'Meno utile, meno patrimonio', voci: ['Rimanenze sottovalutate, costi anticipati', 'Accantonamenti senza fondamento', 'Compensi molto elevati agli amministratori'] },
                { centro: 'VS', classe: 'p', attesa: 3.2 }
            );
            S.passa(1);
            S.chiusa('Quello che si è tolto al fisco lo si chiede alla banca, _con gli interessi_.', { banda: true, icona: 'landmark' });
        }
    });

    G.scena({
        id: 'l-impianto-in-pochi-mesi', cap: 5, chi: 'P', rif: 'Domanda 28',
        nome: 'La pianificazione economico-finanziaria si imposta in pochi mesi',
        quando: 'Pizzutelli: «Ci sono molte società che hanno ottimi uffici amministrativi… l’implementazione di un sistema di pianificazione economico-finanziaria può essere fatta in pochi mesi.»',
        fai: function (S) {
            S.centro();
            S.occhiello('Un sistema di pianificazione economico-finanziaria');
            S.titolo('Si costruisce *in pochi mesi*', { taglia: 'm' });
            S.flusso([
                { icona: 'users', titolo: 'L’ufficio amministrativo', testo: 'In sinergia con consulenti specializzati negli adeguati assetti' },
                { icona: 'navigation', titolo: 'Scelte consapevoli', testo: 'Di gestione, e un orientamento per le decisioni strategiche' },
                { icona: 'trending-up', titolo: 'Risultati migliori', testo: 'Il costo dell’implementazione si ripaga in breve', colore: 'menta' }
            ], { larghezza: 430, passo: 1.6 });
        }
    });

    G.scena({
        id: 'due-orologi-con-la-banca', cap: 5, chi: 'N', rif: 'Domanda 28',
        nome: 'Con la banca, due orologi: l’informazione e i risultati',
        quando: 'Napolitano: «Con la banca però dobbiamo distinguere due orologi.»',
        fai: function (S) {
            S.occhiello('Con la banca, bisogna distinguere');
            S.titolo('Due orologi: *uno veloce, uno lento*', { taglia: 'm' });
            var t = S.t;
            S.html('<div class="orologi n2">' +
                '<div class="orologio vetro menta a-sx" style="--d:' + G.sec(t) + '">' + quadrante(t + .4, .4, 0) +
                '<div><div class="scheda-etichetta">L’informazione · veloce</div><div class="orologio-n">Tre-sei mesi</div>' +
                '<ul><li>Chiusure periodiche affidabili</li><li>Centrale Rischi controllata, senza anomalie</li><li>Una nota integrativa che spiega</li><li>Un dossier pronto da presentare</li></ul></div></div>' +
                '<div class="orologio vetro ambra a-dx" style="--d:' + G.sec(t + 3.4) + '">' + quadrante(t + 3.8, 1, 2) +
                '<div><div class="scheda-etichetta">I risultati di bilancio · più lento</div><div class="orologio-n">Due o tre esercizi</div>' +
                '<ul><li>Margini</li><li>Patrimonio</li><li>Indebitamento</li></ul></div></div>' +
                '</div>');
            S.passa(7);
            S.chiusa('Il momento giusto per iniziare è _adesso_, non quando servirà il finanziamento.', { icona: 'play' });
        }
    });
})(window.NGBGrafiche);
