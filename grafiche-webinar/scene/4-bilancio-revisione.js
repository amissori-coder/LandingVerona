/* Capitolo 4 · Bilancio e revisione legale (domande 16-24). */
(function (G) {
    'use strict';

    G.scena({
        id: 'capitolo-4', cap: 4, chi: 'M', rif: 'Apertura del capitolo 4',
        nome: 'Capitolo 4 · Bilancio e revisione legale',
        quando: 'Miele: «Gli assetti aiutano l’impresa a produrre informazioni tempestive. Concentriamoci sul bilancio…»',
        durata: 8.5,
        fai: function (S) {
            S.capitolo(4, 'Bilancio|*e revisione legale*', 'Che cosa aggiunge al bilancio|la verifica di un revisore indipendente.');
        }
    });

    /* ------------------------------------------------------------ domanda 16 */
    G.scena({
        id: 'paradosso-della-crescita', cap: 4, chi: 'N', rif: 'Domanda 16',
        nome: 'Il bilancio festeggia, la cassa no',
        quando: 'Napolitano: «Un esempio. Un’impresa passa da 8 a 10 milioni di fatturato e chiude con 400 mila euro di utile.»',
        fai: function (S) {
            S.occhiello('Come la banca legge la crescita');
            S.titolo('Il bilancio festeggia.|*La cassa no*', { taglia: 'm' });
            S.cifre([
                { da: 8, a: 10, unita: 'milioni', etichetta: 'Fatturato', titolo: 'Da 8 a 10 milioni', colore: 'menta' },
                { a: 400000, unita: '€', etichetta: 'Utile', titolo: 'Il bilancio festeggia', colore: 'menta' },
                { a: 900000, pre: '+', unita: '€', etichetta: 'Crediti verso clienti', titolo: 'Pagamenti più lunghi, per vendere di più', colore: 'corallo' },
                { a: 400000, pre: '+', unita: '€', etichetta: 'Magazzino', titolo: 'Cresce anche il magazzino', colore: 'corallo' }
            ], { passo: 1.4 });
            S.chiusa('La gestione operativa ha _consumato cassa_ invece di produrla.', { icona: 'trending-down' });
        }
    });

    G.scena({
        id: 'due-letture-dello-stesso-bilancio', cap: 4, chi: 'N', rif: 'Domanda 16',
        nome: 'L’imprenditore vede l’utile, l’analista i flussi e la struttura',
        quando: 'Napolitano: «L’imprenditore vede l’utile. L’analista vede un’impresa che si finanzia a breve per sostenere la crescita…»',
        fai: function (S) {
            S.occhiello('Dove nasce la distanza');
            S.titolo('Lo stesso bilancio, *due letture*', { taglia: 'm' });
            S.confronto(
                { tipo: 'blu', etichetta: 'L’imprenditore', icona: 'user', titolo: 'Vede l’utile', testo: 'L’impresa racconta il conto economico' },
                { tipo: 'ambra', etichetta: 'L’analista', icona: 'scan-search', titolo: 'Legge i flussi e la struttura', testo: 'Un’impresa che si finanzia a breve per sostenere la crescita, con debiti che salgono più in fretta dei margini' },
                { centro: 'VS', classe: 'p' }
            );
        }
    });

    G.scena({
        id: 'operazioni-dell-analista', cap: 4, chi: 'N', rif: 'Domanda 16',
        nome: 'Le quattro operazioni dell’analista',
        quando: 'Napolitano: «E nel leggerli fa tre operazioni. Guarda il rendiconto finanziario e il capitale circolante…» (la quarta scheda su «C’è poi un quarto elemento»)',
        fai: function (S) {
            S.occhiello('Come la banca legge il bilancio');
            S.titolo('Le operazioni *dell’analista*', { taglia: 'm' });
            S.schede([
                { icona: 'activity', etichetta: 'Uno', titolo: 'Guarda', testo: 'Rendiconto finanziario e capitale circolante: i giorni di incasso, il magazzino fermo' },
                { icona: 'layers', etichetta: 'Due', titolo: 'Riclassifica', testo: 'Riporta tra i debiti finanziari le voci che stanno altrove, come i leasing' },
                { icona: 'scale', etichetta: 'Tre', titolo: 'Pesa', testo: 'La qualità degli attivi: i crediti verso clienti in difficoltà, i costi capitalizzati' },
                { icona: 'minus', etichetta: 'E poi', titolo: 'Toglie', testo: 'Le componenti non ricorrenti: una plusvalenza non paga le rate dei prossimi anni', colore: 'ambra' }
            ], { passo: 2 });
        }
    });

    G.scena({
        id: 'debiti-netti-su-margine', cap: 4, chi: 'N', rif: 'Domanda 16',
        nome: 'Debiti finanziari netti su margine operativo lordo: da poco più di 2 a quasi 3,5',
        quando: 'Napolitano: «Un indicatore che l’analista calcola subito è il rapporto tra debiti finanziari netti e margine operativo lordo.»',
        fai: function (S) {
            S.occhiello('L’indicatore che l’analista calcola subito');
            S.colonne('minmax(0, 1fr) 640px', function (S) {
                S.titolo('In un solo anno,|*un’altra azienda*', { taglia: 'm' });
            }, function (S) {
                S.html('<div class="frazione a-sali" ' + S.d() + '><span>Debiti finanziari netti<small>saliti da 2 a 3,1 milioni</small></span><i class="a-riga" ' + S.d(.4) + '></i><span>Margine operativo lordo<small>900.000 euro</small></span></div>');
                S.passa(1.4);
            });
            var t = S.t, tacche = '';
            for (var i = 1; i <= 4; i++) tacche += '<span class="misuratore-tacca a-appari" style="left:' + (i * 20) + '%;--d:' + G.sec(t + .5 + i * .08) + '">' + i + '×</span>';
            S.html('<div class="misuratore">' +
                '<div class="misuratore-pista a-riga" style="--d:' + G.sec(t) + ';--t:1.1s"></div>' + tacche +
                '<div class="misuratore-prima a-appari" style="--da:44.4%;--d:' + G.sec(t + 1.2) + '"></div>' +
                '<div class="misuratore-ago a-appari" style="--da:44.4%;--a:68.8%;--d:' + G.sec(t + 2.6) + '">' +
                '<b data-conta="2.2;3.4;' + (t + 2.6) + ';2.4;1" data-post="×">2,2×</b><i></i></div>' +
                '</div>');
            S.html('<div class="a-appari" style="--d:' + G.sec(t + 1) + ';display:none"></div>');
            S.passa(5.4);
            S.chiusa('Agli occhi della banca: da situazione ordinaria a _da seguire con attenzione_.', { icona: 'eye', classe: 'mt1' });
        }
    });

    G.scena({
        id: 'non-nascondere-anticipare', cap: 4, chi: 'N', rif: 'Domanda 16',
        nome: 'Non nascondere, anticipare',
        quando: 'Napolitano: «A questo punto cosa può fare l’impresa? Non deve sicuramente nascondere, ma deve anticipare.»',
        fai: function (S) {
            S.fondo = 'sinistra';
            S.occhiello('Che cosa può fare l’impresa');
            S.titolo('Non nascondere, *anticipare*', { taglia: 'l' });
            S.elenco([
                { t: 'Spiegare in nota integrativa perché i crediti sono cresciuti', s: 'E con quali tempi di incasso', icona: 'file-text' },
                { t: 'Separare le componenti straordinarie', icona: 'split' },
                { t: 'Dare una spiegazione ai numeri, in modo trasparente', icona: 'eye' }
            ], { passo: 2.4 });
            S.chiusa('La distanza non scompare: diventa _un dialogo_.', { icona: 'handshake' });
        }
    });

    /* ------------------------------------------------------------ domanda 17 */
    G.scena({
        id: 'test-della-sostituzione', cap: 4, chi: 'N', rif: 'Domanda 17',
        nome: 'Il test della sostituzione',
        quando: 'Napolitano: «Vi propongo un test che uso spesso: il test della sostituzione.»',
        fai: function (S) {
            S.colonne('minmax(0, 1fr) 720px', function (S) {
                S.occhiello('Un test per la nota integrativa');
                S.titolo('Il test della|*sostituzione*', { taglia: 'l' });
                S.sotto('Potrei incollare questa frase, identica,|nel bilancio di un’altra azienda?');
                S.passa(3.6);
                S.chiusa('Se la risposta è sì, quella frase _non informa nessuno_.', { icona: 'copy' });
            }, function (S) {
                S.ora(2.2);
                var frase = '<p><mark>«I crediti sono iscritti al presumibile valore di realizzo.»</mark></p>';
                var f = [['A', 0, 0, -3], ['B', 110, 150, 2], ['C', 220, 300, -2]], t = S.t;
                S.html('<div class="fogli">' + f.map(function (x, i) {
                    return '<div class="foglio a-sali" style="left:' + x[1] + 'px;top:' + x[2] + 'px;rotate:' + x[3] + 'deg;--d:' + G.sec(t + i * .9) + '"><b>Nota integrativa · Azienda ' + x[0] + '</b>' + frase +
                        (i === 2 ? '<i></i><i style="width:64%"></i><i style="width:82%"></i>' : '') + '</div>';
                }).join('') +
                    '<div class="timbro a-zoom" style="left:150px;top:462px;--d:' + G.sec(t + 3.6) + '">Lo scrivono tutti</div></div>');
                S.passa(4.4);
            });
        }
    });

    G.scena({
        id: 'che-cosa-legge-l-analista', cap: 4, chi: 'N', rif: 'Domanda 17',
        nome: 'Che cosa interessa all’analista in nota integrativa, rendiconto e relazione sulla gestione',
        quando: 'Napolitano: «Il dato che interessa all’analista invece è un altro: nella nota integrativa i crediti in scadenza…»',
        fai: function (S) {
            S.occhiello('Quello che interessa davvero all’analista');
            var c = S.colonne('minmax(0, 1.12fr) minmax(0, 1fr) minmax(0, 1fr)', function (S) {
                S.riquadro('Nota integrativa', 'file-text', function (S) {
                    S.elenco(['Crediti per scadenza', 'Movimentazione del fondo svalutazione', 'Come si è giunti a quella valutazione', 'Fatti successivi alla chiusura'],
                        { fitto: true, icona: 'check', passo: .55 });
                }).classList.add('p');
            }, function (S) {
                S.riquadro('Rendiconto finanziario', 'activity', function (S) {
                    S.elenco(['Quanta cassa ha prodotto la gestione', 'Quanta ne hanno assorbita gli investimenti', 'Come sono stati finanziati'],
                        { fitto: true, icona: 'check', colore: 'menta', passo: .55 });
                }, { colore: 'menta' }).classList.add('p');
            }, function (S) {
                S.riquadro('Relazione sulla gestione', 'book-open', function (S) {
                    S.elenco(['I rischi', 'L’evoluzione prevedibile'],
                        { fitto: true, icona: 'check', colore: 'ambra', passo: .55 });
                }, { colore: 'ambra' }).classList.add('p');
            });
            c.style.alignItems = 'start'; c.style.gap = '24px';
            S.chiusa('Il rendiconto finanziario: redigetelo e commentatelo, anche quando non è obbligatorio. È la pagina _letta per prima_.', { classe: 'p', icona: 'lightbulb' });
        }
    });

    G.scena({
        id: 'causa-importo-effetto', cap: 4, chi: 'N', rif: 'Domanda 17',
        nome: 'Ogni variazione: una causa, un importo, un effetto sulla cassa',
        quando: 'Napolitano: «Per le variazioni, la regola è semplice: ogni variazione rilevante deve avere una causa, un importo e un effetto sulla cassa.»',
        fai: function (S) {
            S.occhiello('Come spiegare le variazioni rilevanti');
            S.titolo('Una causa, un importo,|*un effetto sulla cassa*', { taglia: 'm' });
            var t = S.t;
            S.html('<div class="confronto p">' +
                '<div class="lato vetro no a-sx" style="--d:' + G.sec(t) + '"><div class="lato-testa">' + G.icona('circle-x', t + .3) + '<span>Non basta</span></div>' +
                '<p class="lato-testo detto">«Il fatturato è diminuito per la contrazione del mercato.»</p></div>' +
                '<div class="contro" style="--d:' + G.sec(t + .2) + '"><span class="a-pop" style="--d:' + G.sec(t + 1.6) + '">' + G.icona('arrow-right', t + 1.7) + '</span></div>' +
                '<div class="lato vetro si a-dx" style="--d:' + G.sec(t + 2.4) + '"><div class="lato-testa">' + G.icona('circle-check', t + 2.7) + '<span>Questa è informazione</span></div>' +
                '<p class="lato-testo detto">«Il fatturato è diminuito del ' + G.fmt('_12%_', t + 3.6) + ' per la perdita di un cliente che valeva ' + G.fmt('_1,1 milioni_', t + 4.6) + ', e il margine è stato in parte recuperato così…»</p></div>' +
                '</div>');
            S.passa(6);
        }
    });

    /* ------------------------------------------------------------ domanda 18 */
    G.scena({
        id: 'errori-piu-frequenti', cap: 4, chi: 'N', rif: 'Domanda 18',
        nome: 'Gli errori più frequenti in bilancio',
        quando: 'Napolitano: «L’errore è una violazione dei principi contabili, ed è compito del revisore individuarlo. I più frequenti…»',
        fai: function (S) {
            S.occhiello('L’errore: una violazione dei principi contabili');
            S.titolo('Gli errori *più frequenti*', { taglia: 'm' });
            S.elenco([
                { t: 'Crediti verso clienti in difficoltà', s: 'A volte già in procedura, ancora iscritti al valore pieno' },
                { t: 'Magazzino a lenta rotazione', s: 'Valutato al costo anche quando il prezzo di vendita è sceso sotto' },
                { t: 'Costi capitalizzati', s: 'Senza reale utilità futura, per migliorare il risultato dell’anno' },
                { t: 'Finanziamenti dei soci', s: 'Non distinti dagli altri debiti, o senza informazioni sulla postergazione' }
            ], { due: true, colore: 'corallo', passo: 1.5 });
            S.chiusa('Ciascuno sposta gli indicatori: _patrimonio, margini, indebitamento_.', { icona: 'gauge' });
        }
    });

    G.scena({
        id: 'magazzino-un-terzo', cap: 4, chi: 'N', rif: 'Domanda 18',
        nome: 'Il magazzino iscritto a 300.000 euro che ne vale forse un terzo',
        quando: 'Napolitano: «Un esempio: un magazzino di ricambi per macchinari fuori produzione, iscritto a 300.000 euro…»',
        fai: function (S) {
            S.occhiello('Un esempio · Ricambi per macchinari fuori produzione');
            S.titolo('Iscritto a 300.000 euro.|*Sul mercato, forse un terzo.*', { taglia: 'm' });
            var t = S.t;
            S.html('<div class="corsie">' +
                '<div class="corsia a-sali" style="--d:' + G.sec(t) + '"><b>In bilancio</b><div class="corsia-pista"><i class="azzurro a-crescih" style="width:100%;--d:' + G.sec(t + .4) + ';--t:1.4s">300.000 €</i></div></div>' +
                '<div class="corsia a-sali" style="--d:' + G.sec(t + 1.6) + '"><b>Sul mercato</b><div class="corsia-pista"><i class="corallo a-crescih" style="width:33.3%;--d:' + G.sec(t + 2) + '">forse un terzo</i></div></div>' +
                '</div>');
            S.passa(3.6);
            S.confronto(
                { tipo: 'si', etichetta: 'Corretto in bilancio', icona: 'file-check-2', titolo: 'È una svalutazione' },
                { tipo: 'no', etichetta: 'Scoperto dalla banca', icona: 'circle-help', titolo: 'È un dubbio su tutto il resto' },
                { centro: '', classe: 'p', attesa: 1.6 }
            );
        }
    });

    G.scena({
        id: 'errore-o-riclassificazione', cap: 4, chi: 'N', rif: 'Domanda 18',
        nome: 'L’errore si evita, la riclassificazione si rende facile',
        quando: 'Napolitano: «La riclassificazione invece non è un errore: è una scelta dell’analista su dati corretti.»',
        fai: function (S) {
            S.occhiello('Due cose diverse');
            S.titolo('L’errore e *la riclassificazione*', { taglia: 'm' });
            S.confronto(
                { tipo: 'no', etichetta: 'L’errore', icona: 'octagon-alert', titolo: 'L’impresa lo deve evitare', voci: ['Una violazione dei principi contabili', 'Individuarlo è compito del revisore'] },
                { tipo: 'blu', etichetta: 'La riclassificazione', icona: 'layers', titolo: 'L’impresa può renderla facile', voci: ['Una scelta dell’analista su dati corretti', 'Leasing, factoring pro-solvendo, finanziamenti soci postergati', 'Servono tutte le informazioni in nota integrativa'] },
                { centro: '', classe: 'p', attesa: 2.4 }
            );
            S.chiusa('Se la banca scopre gli errori da sola, non corregge solo i numeri: _corregge la fiducia_.', { classe: 'p' });
        }
    });

    /* ------------------------------------------------------------ domanda 19 */
    G.scena({
        id: 'che-cosa-dice-il-revisore', cap: 4, chi: 'N', rif: 'Domanda 19',
        nome: 'Che cosa non dice il revisore, e l’unica cosa che dice',
        quando: 'Napolitano: «Il revisore non dice che l’azienda va bene. Non dice che rimborserà il finanziamento.»',
        fai: function (S) {
            S.colonne('minmax(0, 1fr) minmax(0, 1fr)', function (S) {
                S.occhiello('Che cosa non dice il revisore');
                var v = ['Che l’azienda va bene', 'Che rimborserà il finanziamento', 'Se le scelte degli amministratori sono state buone o cattive', 'Che non esiste nessun errore'], t = S.t;
                S.html('<ul class="negati">' + v.map(function (x, i) {
                    return '<li class="a-sx" style="--d:' + G.sec(t + i * 1.2) + '">' + G.icona('x', t + i * 1.2 + .15) + '<span>' + x + '</span></li>';
                }).join('') + '</ul>');
                S.passa(5.2);
            }, function (S) {
                var t = S.t;
                S.html('<div class="lato vetro si a-dx" style="--d:' + G.sec(t) + '"><div class="lato-testa">' + G.icona('badge-check', t + .3) + '<span>Dice una cosa sola, ma fondamentale</span></div>' +
                    '<div class="lato-titolo" style="font-size:50px">Ciò che l’azienda racconta di sé nel bilancio è ' + G.fmt('*attendibile*') + '</div>' +
                    '<p class="lato-testo">Con una sicurezza «ragionevole»: ' + G.fmt('^elevata, ma non assoluta^') + '. Si concentra sugli errori significativi.</p></div>');
                S.passa(3);
            });
        }
    });

    G.scena({
        id: 'le-procedure-del-revisore', cap: 4, chi: 'N', rif: 'Domanda 19',
        nome: 'Le procedure del revisore',
        quando: 'Napolitano: «Per arrivare a dirlo non si limita a guardare i conti. Chiede direttamente a clienti e fornitori la conferma dei saldi.»',
        fai: function (S) {
            S.occhiello('Non si limita a guardare i conti');
            S.titolo('Come arriva a dirlo', { taglia: 'm' });
            S.schede([
                { icona: 'mail', titolo: 'Chiede a clienti e fornitori la conferma dei saldi' },
                { icona: 'landmark', titolo: 'Chiede per iscritto alle banche rapporti, garanzie e fidi' },
                { icona: 'boxes', titolo: 'Assiste all’inventario' },
                { icona: 'calendar-check', titolo: 'Verifica che i ricavi siano nell’esercizio giusto' },
                { icona: 'calendar-clock', titolo: 'Esamina i fatti successivi e la continuità' },
                { icona: 'book-open', titolo: 'Durante l’anno verifica la regolare tenuta della contabilità' }
            ], { colonne: 3, classe: 'compatte', passo: 1.1 });
        }
    });

    G.scena({
        id: 'circolarizzazione', cap: 4, chi: 'N', rif: 'Domanda 19',
        nome: 'La circolarizzazione: il credito da 180.000 euro che ne vale 60.000',
        quando: 'Napolitano: «Un esempio. In una circolarizzazione un cliente risponde che il suo debito non è di 180.000 euro, ma di 60.000…»',
        fai: function (S) {
            S.occhiello('Un esempio · La circolarizzazione');
            S.titolo('Il cliente risponde: *il debito è un altro*', { taglia: 'm' });
            var t = S.t;
            S.html('<div class="cambia">' +
                '<div class="cambia-lato vetro a-sx" style="--d:' + G.sec(t) + '"><div class="scheda-etichetta">In contabilità</div><div class="cambia-n">180.000 €</div><div class="cambia-s">Il credito era iscritto per intero</div></div>' +
                '<div class="cambia-freccia a-pop" style="--d:' + G.sec(t + 1.3) + '">' + G.icona('mail', t + 1.4) + '</div>' +
                '<div class="cambia-lato vetro corallo a-dx" style="--d:' + G.sec(t + 2) + '"><div class="scheda-etichetta">La conferma del cliente</div>' +
                '<div class="cambia-n"><span data-conta="180000;60000;' + (t + 2.8) + ';2.2;0" data-post=" €">60.000 €</span></div><div class="cambia-s">Due forniture sono contestate</div></div>' +
                '</div>');
            S.passa(5.6);
            S.chiusa('Senza la verifica, quel numero sarebbe arrivato in banca _così_.', { icona: 'landmark' });
        }
    });

    G.scena({
        id: 'il-valore-per-l-imprenditore', cap: 4, chi: 'N', rif: 'Domanda 19',
        nome: 'Che cosa ci guadagna l’impresa: tre effetti',
        quando: 'Napolitano: «…il revisore è arrivato prima che vi arrivi qualcun altro.»',
        fai: function (S) {
            S.occhiello('Il bilancio revisionato, visto dall’impresa');
            S.titolo('Per l’impresa, *tre effetti*', { taglia: 'm' });
            S.schede([
                { icona: 'eye', etichetta: 'Uno', titolo: 'Arriva prima', testo: 'Il revisore trova l’errore prima che ci arrivi qualcun altro' },
                { icona: 'mail', etichetta: 'Due', titolo: 'La management letter', testo: 'Accompagna l’azienda verso la corretta espressione dei valori in bilancio' },
                { icona: 'list-checks', etichetta: 'E un effetto meno visibile', titolo: 'La disciplina', testo: 'Sapere che qualcuno verificherà cambia il modo di chiudere i conti', colore: 'menta' }
            ], { passo: 5.5 });
            S.chiusa('Sentirsi sotto esame porta a _valutazioni più corrette_.');
        }
    });

    G.scena({
        id: 'l-incertezza-ha-un-prezzo', cap: 4, chi: 'N', rif: 'Domanda 19',
        nome: 'Per chi concede credito: l’incertezza ha un prezzo',
        quando: 'Napolitano: «Infatti l’analista sa che i crediti, il magazzino, la liquidità sono stati verificati da un soggetto terzo ed indipendente…»',
        fai: function (S) {
            S.occhiello('Per chi concede credito · Numeri verificati');
            S.pillole([
                { t: 'Un soggetto terzo e indipendente', icona: 'user-check' },
                { t: 'Iscritto in un registro pubblico', icona: 'book-open' },
                { t: 'Sottoposto a controlli di qualità', icona: 'shield-check' }
            ], { passo: 1.6, classe: 'mt0' });
            S.passa(3.5);
            S.titolo('Meno incertezza. E l’incertezza *ha un prezzo*', { taglia: 'm', classe: 'mt3' });
            S.passa(1.5);
            S.schede([
                { icona: 'minus', titolo: 'Meno rettifiche prudenziali', colore: 'menta' },
                { icona: 'gauge', titolo: 'Un minore indice di rischio', colore: 'menta' }
            ], { classe: 'compatte', passo: 2 });
        }
    });

    G.scena({
        id: 'posso-fidarmi-di-questi-numeri', cap: 4, chi: 'N', rif: 'Domanda 19',
        nome: '«Posso fidarmi di questi numeri?»',
        quando: 'Napolitano: «Una precisazione onesta: nessuno può promettere che un bilancio revisionato ottenga automaticamente un tasso migliore.»',
        fai: function (S) {
            S.fondo = 'centro';
            S.centro();
            S.occhiello('La domanda più importante della banca');
            S.citazione('«Posso fidarmi|di *questi numeri*?»', { taglia: 'xl', virgolette: false });
            S.sotto('Il bilancio revisionato gliela toglie.|Nessuno può promettere un tasso migliore, ma il resto|della conversazione ^parte da lì^.', { classe: 'mt3' });
        }
    });

    /* ------------------------------------------------------------ domanda 20 */
    G.scena({
        id: 'revisione-solo-formale', cap: 4, chi: 'N', rif: 'Domanda 20',
        nome: 'Il revisore che arriva tardi e chiede poco',
        quando: 'Napolitano: «Quando un revisore arriva tardi, e quindi compare solo a ridosso dell’assemblea…»',
        durata: 13,
        fai: function (S) {
            S.occhiello('Quello che il revisore non deve fare');
            S.titolo('Arriva tardi *e chiede poco*', { taglia: 'm' });
            S.schede([
                { icona: 'alarm-clock', colore: 'corallo', titolo: 'Arriva tardi', testo: 'A ridosso dell’assemblea, quando non c’è più tempo per correggere nulla' },
                { icona: 'file-text', colore: 'corallo', titolo: 'Chiede poco', testo: 'Nessuna conferma esterna, nessuna presenza all’inventario' }
            ], { passo: 5.5 });
        }
    });

    G.scena({
        id: 'revisione-di-qualita', cap: 4, chi: 'N', rif: 'Domanda 20',
        nome: 'Come si riconosce una revisione di qualità',
        quando: 'Napolitano: «Una revisione di qualità è l’opposto. Parte dalla comprensione dell’azienda…»',
        fai: function (S) {
            S.occhiello('Una revisione di qualità è l’opposto');
            S.elenco([
                { t: 'Parte dalla comprensione dell’azienda', s: 'Settore, clienti, rischi tipici', icona: 'search' },
                { t: 'Ha un piano e un calendario', s: 'Verifiche durante l’anno, non solo a fine esercizio', icona: 'calendar-range' },
                { t: 'Produce prove esterne', s: 'Con le procedure che usa', icona: 'mail' },
                { t: 'Comunica e lascia una traccia scritta', s: 'Con amministratori e organo di controllo', icona: 'pen-line' },
                { t: 'Ha dietro un’organizzazione', s: 'Qualità, formazione continua, controlli pubblici', icona: 'building-2' },
                { t: 'È indipendente', s: 'Chi tiene la contabilità o prepara il bilancio controllerebbe sé stesso', icona: 'shield-check' }
            ], { due: true, passo: 1.3, colore: 'menta', classe: 'mt1' });
            S.chiusa('Alla fine, due documenti: la relazione, pubblica, e una _lettera riservata_ con i suggerimenti.', { classe: 'p', icona: 'files' });
        }
    });

    G.scena({
        id: 'cinque-domande-per-scegliere', cap: 4, chi: 'N', rif: 'Domanda 20',
        nome: 'Cinque domande per scegliere il revisore',
        quando: 'Napolitano: «Nella scelta, il mio consiglio è non partire dal prezzo ma da cinque domande.»',
        fai: function (S) {
            S.fondo = 'sinistra';
            S.occhiello('Nella scelta del revisore');
            S.titolo('Non partire dal prezzo, ma da *cinque domande*', { taglia: 's' });
            S.elenco([
                'Chi fa materialmente il lavoro?',
                'Quante ore prevedete?',
                'Con quale calendario?',
                'Che cosa riceverò oltre alla relazione?',
                'Come gestite i rapporti con il collegio sindacale e con i miei consulenti?'
            ], { fitto: true, passo: 1.2, classe: 'mt1' });
            S.chiusa('Un’offerta molto più bassa delle altre _non è un segno di qualità_.', { classe: 'p', banda: true, icona: 'clock' });
        }
    });

    G.scena({
        id: 'due-documenti-del-revisore', cap: 4, chi: 'N', rif: 'Domanda 20',
        nome: 'Alla fine, due documenti: la relazione e la management letter',
        quando: 'Napolitano: «…il revisore deve lasciare due documenti: il primo che è la relazione, e una seconda riservata, la cosiddetta management letter…»',
        durata: 14,
        fai: function (S) {
            S.occhiello('Che cosa deve lasciare il revisore');
            S.titolo('Alla fine, *due documenti*', { taglia: 'm' });
            S.schede([
                { icona: 'stamp', etichetta: 'Il primo', titolo: 'La relazione', testo: 'Con il giudizio sul bilancio' },
                { icona: 'mail', etichetta: 'Il secondo, riservato', titolo: 'La management letter', testo: 'Le osservazioni e i suggerimenti di fine anno', colore: 'menta' }
            ], { passo: 3 });
            S.chiusa('Se arriva solo la prima, conviene _chiedersi perché_.', { classe: 'p' });
        }
    });

    /* ------------------------------------------------------------ domanda 21 */
    G.scena({
        id: 'articolo-2477', cap: 4, chi: 'N', rif: 'Domanda 21',
        nome: 'Art. 2477: quando la S.r.l. deve nominare organo di controllo o revisore',
        quando: 'Napolitano: «La regola è nell’articolo 2477 del codice civile.»',
        fai: function (S) {
            S.occhiello('Art. 2477 del codice civile · La nomina nella S.r.l.');
            S.titolo('Basta *un solo limite*, per due esercizi consecutivi', { taglia: 's' });
            S.cifre([
                { a: 4, unita: 'milioni', etichetta: 'Attivo' },
                { a: 4, unita: 'milioni', etichetta: 'Ricavi' },
                { a: 20, unita: 'in media', etichetta: 'Dipendenti' }
            ], { passo: 1 });
            S.pillole([
                { t: 'Oppure: redige il bilancio consolidato', icona: 'files' },
                { t: 'Oppure: controlla una società obbligata alla revisione', icona: 'network' }
            ], { passo: .7, classe: 'mt2' });
            S.chiusa('Un limite, non due: è qui che _molti si sbagliano_.', { icona: 'circle-alert', classe: 'mt2' });
        }
    });

    G.scena({
        id: 'nomina-entro-trenta-giorni', cap: 4, chi: 'N', rif: 'Domanda 21',
        nome: 'La nomina entro trenta giorni, l’incarico di tre esercizi',
        quando: 'Napolitano: «Quando scatta, l’assemblea che approva il bilancio in cui le soglie risultano superate deve nominare entro trenta giorni…»',
        fai: function (S) {
            S.centro();
            S.occhiello('Quando l’obbligo scatta');
            S.titolo('La nomina *entro trenta giorni*', { taglia: 'm' });
            S.flusso([
                { icona: 'trending-up', titolo: 'Soglie superate', testo: 'Per due esercizi consecutivi' },
                { icona: 'users', titolo: 'L’assemblea nomina', testo: 'Entro 30 giorni: organo di controllo, anche monocratico, o revisore', colore: 'ambra' },
                { icona: 'calendar-range', titolo: 'L’incarico dura', testo: 'Tre esercizi' },
                { icona: 'undo-2', titolo: 'L’obbligo cessa', testo: 'Solo dopo tre esercizi consecutivi sotto tutti i limiti' }
            ], { larghezza: 340, passo: 1.3 });
            S.chiusa('Ogni anno, alla chiusura, vanno verificati _i tre parametri_.', { icona: 'repeat', classe: 'mt4' });
        }
    });

    G.scena({
        id: 'organo-di-controllo-o-revisore', cap: 4, chi: 'N', rif: 'Domanda 21',
        nome: 'Organo di controllo o revisore: la scelta non è indifferente',
        quando: 'Napolitano: «La scelta non è indifferente, perché questo comporta anche una variabilità dei controlli.»',
        fai: function (S) {
            S.occhiello('La scelta non è indifferente');
            S.titolo('Organo di controllo *o revisore?*', { taglia: 'm' });
            S.confronto(
                { tipo: 'si', etichetta: 'Sindaco unico o collegio', icona: 'eye', titolo: 'Un presidio completo', voci: ['Come un collegio sindacale, con in più la revisione', 'Vigila sull’osservanza della legge e dello statuto', 'Verifica tutti gli ambiti dell’attività'] },
                { tipo: 'blu', etichetta: 'Il solo revisore', icona: 'calculator', titolo: 'Il controllo contabile', testo: 'Soltanto il controllo dei conti' },
                { centro: 'o', classe: 'p', attesa: 2.6 }
            );
        }
    });

    G.scena({
        id: 'se-la-nomina-viene-omessa', cap: 4, chi: 'N', rif: 'Domanda 21',
        nome: 'Se la nomina viene omessa',
        quando: 'Napolitano: «Se la nomina viene omessa, vi provvede il tribunale…»',
        fai: function (S) {
            S.occhiello('Se la nomina viene omessa');
            S.titolo('Provvede *il tribunale*', { taglia: 'm' });
            S.elenco([
                { t: 'Su richiesta di qualsiasi interessato', s: 'O su segnalazione del conservatore del registro delle imprese', icona: 'gavel' },
                { t: 'Bilanci approvati senza la relazione', s: 'La delibera si espone a contestazioni', icona: 'file-warning' },
                { t: 'La responsabilità ricade sugli amministratori', icona: 'scale' },
                { t: 'Un bilancio senza relazione è visibile a chiunque', s: 'Banche comprese: un analista attento si chiede subito perché', icona: 'eye' }
            ], { due: true, passo: 1.5, colore: 'corallo' });
        }
    });

    /* ------------------------------------------------------------ domanda 22 */
    G.scena({
        id: 'revisione-volontaria-quando', cap: 4, chi: 'N', rif: 'Domanda 22',
        nome: 'Quando ha senso la revisione volontaria',
        quando: 'Napolitano: «La revisione volontaria ha senso in momenti precisi…»',
        fai: function (S) {
            S.occhiello('Per un’impresa non obbligata');
            S.titolo('Quando ha senso *la revisione volontaria*', { taglia: 'm' });
            S.schede([
                { icona: 'landmark', titolo: 'Un finanziamento rilevante o un minibond' },
                { icona: 'handshake', titolo: 'L’ingresso di un socio o di un investitore' },
                { icona: 'key', titolo: 'Una cessione o un passaggio generazionale' },
                { icona: 'award', titolo: 'Grandi clienti, o gare che valutano la solidità' },
                { icona: 'trending-up', titolo: 'Le soglie che presto saranno superate', colore: 'menta' },
                { icona: 'rocket', titolo: 'Partire un anno prima: processi già pronti', colore: 'menta' }
            ], { colonne: 3, classe: 'compatte', passo: 1.1 });
        }
    });

    G.scena({
        id: 'revisione-o-esame-limitato', cap: 4, chi: 'N', rif: 'Domanda 22',
        nome: 'Revisione o esame limitato: due livelli di sicurezza',
        quando: 'Napolitano: «L’alternativa è l’esame limitato, che costa meno ma offre una sicurezza diversa.»',
        fai: function (S) {
            S.occhiello('Due incarichi, due livelli di sicurezza');
            S.titolo('Revisione *o esame limitato?*', { taglia: 'm' });
            S.confronto(
                { tipo: 'si', etichetta: 'La revisione', icona: 'scan-search', titolo: '«È corretto»', voci: ['Raccoglie prove, anche esterne', 'Conclude in forma positiva'] },
                { tipo: 'ambra', etichetta: 'L’esame limitato', icona: 'search', titolo: '«Non abbiamo visto nulla che faccia pensare il contrario»', voci: ['Colloqui e analisi comparative', 'Conclude in forma negativa', 'Costa meno: un ottimo primo passo'] },
                { centro: 'VS', classe: 'p', attesa: 2.6 }
            );
            S.chiusa('Dove la revisione è obbligatoria, l’esame limitato _non la sostituisce_.', { classe: 'p', icona: 'circle-alert' });
        }
    });

    /* ------------------------------------------------------------ domanda 23 */
    G.scena({
        id: 'rilievi-richiamo-incertezza', cap: 4, chi: 'N', rif: 'Domanda 23',
        nome: 'Giudizio con rilievi, richiamo d’informativa, incertezza significativa',
        quando: 'Napolitano: «Tre espressioni che sembrano simili, ma che per chi legge hanno un peso molto diverso.»',
        fai: function (S) {
            S.occhiello('Tre espressioni simili, un peso molto diverso');
            S.schede([
                { icona: 'file-warning', colore: 'corallo', etichetta: 'Giudizio modificato', titolo: 'Giudizio con rilievi', testo: '«Il bilancio è attendibile, tranne che per questo»' },
                { icona: 'info', etichetta: 'Non modifica il giudizio', titolo: 'Richiamo d’informativa', testo: 'Richiama l’attenzione su un fatto essenziale, che gli amministratori hanno già descritto correttamente' },
                { icona: 'triangle-alert', colore: 'ambra', etichetta: 'Una sezione dedicata', titolo: 'Incertezza significativa sulla continuità', testo: 'Se è descritta in modo adeguato, il giudizio resta senza modifiche' }
            ], { passo: 2.6, classe: 'mt1' });
        }
    });

    G.scena({
        id: 'il-giudizio-si-costruisce', cap: 4, chi: 'N', rif: 'Domanda 23',
        nome: 'Il giudizio non si negozia: si costruisce durante l’anno',
        quando: 'Napolitano: «Come si gestisce? Con il tempo. Il revisore non negozia il proprio giudizio, ma lo costruisce durante l’anno…»',
        fai: function (S) {
            S.occhiello('Come si gestisce? Con il tempo');
            S.titolo('Il giudizio non si negozia:|*si costruisce durante l’anno*', { taglia: 's' });
            S.confronto(
                { tipo: 'no', etichetta: 'Non affrontato in tempo', icona: 'file-warning', titolo: 'Un rilievo nella relazione', testo: 'Crediti scaduti da anni verso un cliente fallito, mai svalutati: il revisore quantifica l’effetto e lo scrive' },
                { tipo: 'si', etichetta: 'Affrontato a febbraio', icona: 'calendar-check', titolo: 'Una semplice scrittura di rettifica', testo: 'Lo stesso problema, con il tempo per correggere' },
                { centro: 'VS', classe: 'p', attesa: 2.8 }
            );
        }
    });

    G.scena({
        id: 'non-deve-scoprirla-leggendola', cap: 4, chi: 'N', rif: 'Domanda 23',
        nome: 'La banca non deve scoprire la relazione leggendola',
        quando: 'Napolitano: «E con la banca, una regola sola: non deve scoprire la relazione leggendola.»',
        fai: function (S) {
            S.fondo = 'centro';
            S.centro();
            S.occhiello('Con la banca, una regola sola');
            S.citazione('Non deve scoprire la relazione *leggendola*.', { taglia: 'xl', virgolette: false });
            S.sotto('Deve sentirsela spiegare prima,|insieme alle ^azioni che l’impresa ha già avviato^.', { classe: 'mt3' });
        }
    });

    G.scena({
        id: 'tre-cose-davanti-all-incertezza', cap: 4, chi: 'P', rif: 'Domanda 23',
        nome: 'Davanti a un’incertezza sulla continuità: presentarsi con tre cose',
        quando: 'Pizzutelli: «Tra queste informative c’è sicuramente il piano d’azione con cui ritiene di poter uscire dalla problematica dell’incertezza…»',
        fai: function (S) {
            S.occhiello('Davanti a un’incertezza sulla continuità · OIC 11');
            S.titolo('Spiegare la crisi, *prima che la banca la scopra*', { taglia: 'm' });
            S.schede([
                { icona: 'list-checks', etichetta: 'Uno', titolo: 'Il piano d’azione', testo: 'In nota integrativa: come l’impresa ritiene di uscire dall’incertezza' },
                { icona: 'file-text', etichetta: 'Due', titolo: 'Le assunzioni', testo: 'Su che cosa poggia il piano: condivise e ben documentate' },
                { icona: 'wallet', etichetta: 'Tre', titolo: 'Un piano di liquidità annuale', testo: 'Un budget di tesoreria messo a disposizione della banca' }
            ], { passo: 4 });
            S.chiusa('Non dare informazioni è _un pessimo curriculum_.', { classe: 'p' });
        }
    });

    /* ------------------------------------------------------------ domanda 24 */
    G.scena({
        id: 'ha-il-controllo-della-situazione', cap: 4, chi: 'N', rif: 'Domanda 24',
        nome: 'Ritardo, perdita, patrimonio eroso: l’impresa ha il controllo?',
        quando: 'Napolitano: «Allora, ritardo, perdita e patrimonio eroso sono tre fatti diversi che la banca legge sempre con la stessa domanda.»',
        fai: function (S) {
            S.centro();
            S.occhiello('Ritardo, perdita, patrimonio eroso · Una sola domanda');
            S.titolo('«L’impresa ha *il controllo della situazione?*»', { taglia: 'm' });
            S.passa(6.5);
            S.flusso([
                { icona: 'search', titolo: 'La causa', testo: 'Specifica e quantificata: sempre causa ed effetto' },
                { icona: 'calendar-clock', titolo: 'I tempi', testo: 'Il maggior termine non può diventare un’abitudine' },
                { icona: 'list-checks', titolo: 'La coerenza', testo: 'Con quello che l’impresa indica, e gli eventi successivi esposti in modo trasparente' }
            ], { larghezza: 420, passo: 1.6 });
        }
    });

    G.scena({
        id: 'la-causa-quantificata', cap: 4, chi: 'N', rif: 'Domanda 24',
        nome: 'La causa: non «la congiuntura», ma causa ed effetto',
        quando: 'Napolitano: «…non certo la congiuntura, ma la perdita riportata in bilancio deriva da una svalutazione del credito o da costi di avvio di una nuova linea…»',
        fai: function (S) {
            S.occhiello('La causa: specifica e quantificata');
            S.titolo('Non «la congiuntura»: *causa ed effetto*', { taglia: 'm' });
            S.schede([
                { icona: 'file-warning', etichetta: 'La perdita deriva da', titolo: 'Una svalutazione del credito', colore: 'corallo' },
                { icona: 'rocket', etichetta: 'Oppure da', titolo: 'I costi di avvio di una nuova linea', colore: 'ambra' }
            ], { passo: 2.2 });
            S.passa(5);
            S.chiusa('Il maggior termine di 180 giorni: solo se lo statuto lo prevede e ci sono _ragioni particolari_. Usarlo ogni anno è un segnale.', { classe: 'p', icona: 'calendar-clock' });
        }
    });

    G.scena({
        id: 'i-soci-devono-decidere', cap: 4, chi: 'P', rif: 'Domanda 24',
        nome: 'Se il patrimonio è eroso, i soci devono decidere',
        quando: 'Pizzutelli: «Le spiegazioni però devono essere accompagnate da fatti. Se il patrimonio è eroso, i soci devono decidere…»',
        nota: 'Non usata: nella registrazione questo passaggio non c’è.',
        fai: function (S) {
            S.occhiello('Le spiegazioni vanno accompagnate da fatti');
            S.titolo('Se il patrimonio è eroso, *i soci devono decidere*', { taglia: 's' });
            S.schede([
                { icona: 'hand-coins', titolo: 'Un versamento in conto capitale' },
                { icona: 'undo-2', titolo: 'La rinuncia a finanziamenti già erogati, che diventano patrimonio' },
                { icona: 'trending-up', titolo: 'Una ricapitalizzazione' }
            ], { classe: 'compatte', passo: 1.1 });
            S.passa(.6);
            S.pillole([
                { t: 'Perdita oltre un terzo del capitale: in assemblea', icona: 'users', colore: 'ambra' },
                { t: 'Misure su costi, prezzi e incassi', icona: 'settings' },
                { t: 'Una tesoreria per i prossimi dodici mesi', icona: 'wallet' }
            ], { passo: 1, classe: 'mt3' });
        }
    });

    G.scena({
        id: 'una-perdita-senza-un-programma', cap: 4, chi: 'P', rif: 'Domanda 24',
        nome: 'La banca non accetta una perdita senza un programma',
        quando: 'Pizzutelli: «La banca può accettare una perdita; difficilmente accetta una perdita senza un programma.»',
        durata: 10,
        nota: 'Non usata: nella registrazione questo passaggio non c’è.',
        fai: function (S) {
            S.fondo = 'centro';
            S.centro();
            S.citazione('La banca può accettare una perdita;|difficilmente accetta|*una perdita senza un programma*.', { chi: '^Stefano Pizzutelli^' });
        }
    });
})(window.NGBGrafiche);
