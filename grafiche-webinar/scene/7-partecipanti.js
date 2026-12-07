/* Capitolo 7 · Le domande dei partecipanti. */
(function (G) {
    'use strict';

    G.scena({
        id: 'capitolo-7', cap: 7, chi: 'M', rif: 'Apertura del capitolo 7',
        nome: 'Capitolo 7 · Le domande dei partecipanti',
        quando: 'Miele: «Prima di chiudere, diamo spazio alle domande arrivate in fase di iscrizione. Ne abbiamo scelte otto…»',
        durata: 8.5,
        fai: function (S) {
            S.capitolo(7, 'Le domande|*dei partecipanti*', 'Otto domande arrivate in fase di iscrizione:|per ciascuna risponde un solo relatore.');
        }
    });

    // le otto domande: la cartina, il nome, la citta', il testo
    var domande = [
        ['mirella', 'Mirella', "L'Aquila", 'Quali sono i numeri da controllare sempre per evitare la crisi d’impresa?', ''],
        ['antonello', 'Antonello', 'Catania', 'Come far revocare garanzie personali precedentemente concesse?', ''],
        ['stefania', 'Stefania', 'Fano', 'Quale può essere il valore aggiunto per l’impresa che è soggetta a revisione?', ''],
        ['maria-cristina', 'Maria Cristina', 'Milano', 'Quali responsabilità incombono sul revisore e quali sull’amministratore in presenza di evidenti errori sostanziali?', 'm'],
        ['stefano', 'Stefano', 'Genova', 'Come utilizzare la liquidità in eccesso?', ''],
        ['katia', 'Katia', 'Besana in Brianza', 'Come presentarsi al meglio per una richiesta di credito alle banche?', ''],
        ['alessandra', 'Alessandra', 'Roma', 'Quali sono le azioni da compiere in modo da avere sempre un rating positivo?', ''],
        ['valentino', 'Valentino', 'Palau', 'Mi interessa approfondire il tema del merito creditizio, per proporre alle banche operazioni fattibili.', 'm']
    ];
    var risposte = {};

    function domanda(i) {
        var d = domande[i];
        G.scena({
            id: 'domanda-' + d[0], cap: 7, chi: 'M', rif: 'Domanda dei partecipanti ' + (i + 1),
            nome: 'La domanda di ' + d[1] + ', da ' + d[2].replace("'", '’'),
            quando: 'Miele legge la domanda ' + (i + 1) + ' dei partecipanti: «' + d[3] + '»',
            fai: function (S) { S.domanda(d[1], d[2], d[3], { taglia: d[4] }); }
        });
        (risposte[d[0]] || []).forEach(function (r) { G.scena(r); });
    }

    /* ---------------------------------------------------- le risposte */
    risposte.stefania = [{
        id: 'tre-vantaggi-meno-evidenti', cap: 7, chi: 'N', rif: 'Domanda dei partecipanti 3',
        nome: 'Tre vantaggi meno evidenti della revisione',
        quando: 'Napolitano: «…i controlli sono solo la parte visibile. Della lettera di suggerimenti ho già parlato; aggiungo tre vantaggi meno evidenti.»',
        fai: function (S) {
            S.occhiello('I controlli sono solo la parte visibile');
            S.titolo('Tre vantaggi *meno evidenti*', { taglia: 'm' });
            S.schede([
                { icona: 'circle-dollar-sign', etichetta: 'Il primo', titolo: 'Il valore dell’azienda', testo: 'Una due diligence più rapida: meno sorprese, meno rettifiche al prezzo, meno garanzie chieste dal compratore' },
                { icona: 'award', etichetta: 'Il secondo', titolo: 'La reputazione verso tutti', testo: 'Il grande cliente, chi assicura i crediti, l’ente che valuta una gara: tutti guardano il bilancio' },
                { icona: 'binoculars', etichetta: 'Il terzo', titolo: 'Il confronto con l’esterno', testo: 'Metodo e termini di paragone: nota per primo ciò che è fuori linea rispetto a imprese simili' }
            ], { passo: 2.6 });
            S.chiusa('Un bilancio verificato tutela anche _chi lo approva_.', { icona: 'shield-check' });
        }
    }];

    risposte['maria-cristina'] = [{
        id: 'chi-risponde-di-che-cosa', cap: 7, chi: 'N', rif: 'Domanda dei partecipanti 4',
        nome: 'L’amministratore risponde dell’errore, il revisore di non averlo visto',
        quando: 'Napolitano: «La distinzione è netta, e la riassumo così: l’amministratore risponde dell’errore; il revisore risponde di non averlo visto quando avrebbe dovuto.»',
        fai: function (S) {
            S.occhiello('Errori significativi in bilancio · La distinzione è netta');
            S.confronto(
                { tipo: 'ambra', etichetta: 'L’amministratore', icona: 'user', titolo: 'Risponde dell’errore', voci: ['Il bilancio lo redige lui', 'Risponde verso la società, i soci e i creditori', 'Errore consapevole su fatti rilevanti: false comunicazioni sociali'] },
                { tipo: 'blu', etichetta: 'Il revisore', icona: 'scan-search', titolo: 'Risponde di non averlo visto', voci: ['Quando avrebbe dovuto individuarlo', 'Se lo trova: ne chiede la correzione, o modifica il giudizio', 'Per negligenza: risponde in solido dei danni'] },
                { centro: '', classe: 'p', attesa: 3.6 }
            );
            S.passa(1);
            S.chiusa('Sindaci, dal 12 aprile 2025: salvo il dolo, il risarcimento ha _un tetto_, multiplo del compenso.', { classe: 'p', icona: 'info' });
        }
    }];

    risposte.stefano = [{
        id: 'liquidita-in-eccesso', cap: 7, chi: 'P', rif: 'Domanda dei partecipanti 5',
        nome: 'La liquidità in eccesso: consolidarsi e investire',
        quando: 'Pizzutelli: «Io direi: dipende dal settore.»',
        nota: 'La risposta di Pizzutelli parte con un aneddoto: la scheda entra su «Io direi: dipende dal settore».',
        fai: function (S) {
            S.occhiello('Dipende dal settore. Ma in generale');
            S.titolo('L’idea è sempre *consolidarsi*', { taglia: 'm' });
            S.schede([
                { icona: 'rocket', titolo: 'Investire per non restare indietro rispetto ai concorrenti' },
                { icona: 'shield', titolo: 'Più strumenti di difesa dai cyber attacchi' },
                { icona: 'zap', titolo: 'Flessibilità e velocità di decisione' },
                { icona: 'network', titolo: 'Assetti organizzativi e amministrativi', colore: 'menta' }
            ], { colonne: 2, classe: 'compatte', passo: 1.5 });
            S.chiusa('Per prendere _decisioni informate_ in tempi brevissimi.', { icona: 'lightbulb' });
        }
    }];

    risposte.katia = [{
        id: 'un-dossier-non-una-richiesta', cap: 7, chi: 'N', rif: 'Domanda dei partecipanti 6',
        nome: 'In banca con un dossier di cinque documenti',
        quando: 'Napolitano: «Katia, il consiglio principale è uno: presentarsi prima di averne bisogno, e con un dossier, non con una richiesta.»',
        fai: function (S) {
            S.fondo = 'sinistra';
            S.occhiello('Presentarsi prima di averne bisogno');
            S.titolo('Con un dossier, *non con una richiesta*', { taglia: 's' });
            S.elenco([
                'L’ultimo bilancio, con il rendiconto finanziario commentato e la relazione del revisore',
                'Una situazione infrannuale, con le rettifiche',
                'Il budget e la tesoreria a dodici mesi',
                'Una Centrale Rischi letta e, se serve, già corretta',
                'Una nota di una pagina: chi siamo, quanto chiediamo, per fare che cosa, come lo rimborseremo'
            ], { fitto: true, passo: 1.6, classe: 'mt1' });
        }
    }, {
        id: 'due-regole-con-la-banca', cap: 7, chi: 'N', rif: 'Domanda dei partecipanti 6',
        nome: 'Due regole: la forma tecnica giusta, e niente sorprese',
        quando: 'Napolitano: «Poi due regole. La prima: chiedere la forma tecnica giusta per lo scopo giusto.»',
        fai: function (S) {
            S.occhiello('Poi, due regole');
            S.schede([
                { icona: 'target', etichetta: 'La prima', titolo: 'La forma tecnica giusta per lo scopo giusto', testo: 'Un investimento si finanzia a medio termine, non con lo scoperto. Il circolante, con linee a breve coerenti con i tempi di incasso' },
                { icona: 'megaphone', etichetta: 'La seconda', titolo: 'Niente sorprese', testo: 'Una perdita, un cliente perso, un ritardo vanno detti per primi: con i numeri, e con le azioni già avviate' }
            ], { passo: 3, classe: 'mt1' });
            S.chiusa('Una banca che non deve indovinare _decide prima_.', { banda: true, icona: 'zap' });
        }
    }];

    risposte.alessandra = [{
        id: 'il-rating-si-costruisce-ogni-mese', cap: 7, chi: 'N', rif: 'Domanda dei partecipanti 7',
        nome: 'Il rating si costruisce ogni mese: tre tipi di azioni',
        quando: 'Napolitano: «Alessandra, il rating non si costruisce una volta l’anno, con il bilancio: si costruisce ogni mese.»',
        fai: function (S) {
            S.occhiello('Non una volta l’anno, con il bilancio');
            S.titolo('Il rating si costruisce *ogni mese*', { taglia: 'm' });
            var c = S.colonne('minmax(0, 1.1fr) minmax(0, 1fr) minmax(0, 1fr)', function (S) {
                S.riquadro('La Centrale Rischi', 'database', function (S) {
                    S.elenco(['Non sconfinare mai', 'Non usare i fidi sempre al cento per cento', 'Pagare le rate alla scadenza', 'Chiederla ogni anno alla Banca d’Italia'], { fitto: true, icona: 'check', passo: .7 });
                }).classList.add('p');
            }, function (S) {
                S.passa(.6);
                S.riquadro('Il bilancio', 'file-text', function (S) {
                    S.elenco(['Depositarlo nei termini', 'Lasciare in azienda una parte degli utili', 'Finanziamenti dei soci: valutare se farne patrimonio'], { fitto: true, icona: 'check', colore: 'menta', passo: .7 });
                }, { colore: 'menta' }).classList.add('p');
            }, function (S) {
                S.passa(.6);
                S.riquadro('Tutto il resto', 'clock', function (S) {
                    S.elenco(['Puntualità con fornitori, fisco ed enti previdenziali', 'Niente protesti, ipoteche giudiziali, pignoramenti'], { fitto: true, icona: 'check', colore: 'ambra', passo: .7 });
                }, { colore: 'ambra' }).classList.add('p');
            });
            c.style.alignItems = 'start'; c.style.gap = '24px'; c.style.marginTop = '36px';
            S.chiusa('Tutte le fonti devono raccontare _la stessa storia_.', { icona: 'link' });
        }
    }];

    risposte.valentino = [{
        id: 'un-biglietto-da-visita-decisivo', cap: 7, chi: 'P', rif: 'Domanda dei partecipanti 8',
        nome: 'La PMI in crescita che si presenta con un biglietto da visita decisivo',
        quando: 'Pizzutelli: «Immaginiamo di essere una PMI in crescita: 2024 3 milioni di fatturato, 2025 5 milioni, 2026 6 milioni.»',
        fai: function (S) {
            S.fondo = 'sinistra';
            S.colonne('560px minmax(0, 1fr)', function (S) {
                var d = function (dt) { return 'style="--d:' + S.at(dt) + '"'; };
                var barre = [[2024, 3, 130], [2025, 5, 217], [2026, 6, 260]].map(function (b, i) {
                    var x = 40 + i * 180;
                    return '<rect class="b" ' + d(.3 + i * .5) + ' x="' + x + '" y="' + (360 - b[2]) + '" width="120" height="' + b[2] + '" rx="14"/>' +
                        '<text class="a-appari" ' + d(.9 + i * .5) + ' x="' + (x + 60) + '" y="' + (340 - b[2]) + '" font-size="44" font-weight="900">' + b[1] + '</text>' +
                        '<text class="a-appari" ' + d(.5 + i * .5) + ' x="' + (x + 60) + '" y="402" font-size="26" font-weight="700" fill="#B9DAF7" style="fill:#B9DAF7">' + b[0] + '</text>';
                }).join('');
                S.html('<svg class="crescita" viewBox="0 0 560 420"><defs><linearGradient id="crescita-sfuma" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B9DAF7"/><stop offset="1" stop-color="#3F7FBD"/></linearGradient></defs>' +
                    '<line x1="20" y1="362" x2="540" y2="362" stroke="rgba(255,255,255,.3)" stroke-width="2"/>' + barre +
                    '<text class="a-appari" ' + d(2.4) + ' x="280" y="26" font-size="24" font-weight="700" style="fill:rgba(255,255,255,.7)" letter-spacing="3">MILIONI DI FATTURATO</text></svg>');
            }, function (S) {
                S.ora(1);
                S.occhiello('Una PMI in crescita, in banca');
                S.titolo('Un biglietto da visita *decisivo*', { taglia: 's' });
                S.passa(1.4);
                S.elenco([
                    { t: 'Una parte sulla sostenibilità', s: 'Nella relazione sulla gestione, anche se non è obbligatoria' },
                    { t: 'Un bilancio rivisto da un revisore', s: 'Anche se la società è ancora sotto i limiti' },
                    { t: 'Un budget annuale e triennale', s: 'Finanziario e di investimenti' }
                ], { icona: 'check', colore: 'menta', passo: 1.6, classe: 'mt1' });
                S.chiusa('Non il bilancio abbreviato, _la stretta di mano_ e nient’altro.', { classe: 'p', icona: 'handshake' });
            });
        }
    }];

    for (var i = 0; i < domande.length; i++) domanda(i);
})(window.NGBGrafiche);
