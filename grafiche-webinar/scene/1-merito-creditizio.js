/* Capitolo 1 · Breve premessa sul merito creditizio (domande 1-5). */
(function (G) {
    'use strict';

    G.scena({
        id: 'capitolo-1', cap: 1, chi: 'M', rif: 'Apertura del capitolo 1',
        nome: 'Capitolo 1 · Breve premessa sul merito creditizio',
        quando: 'Prima della domanda 1. Miele: «Parto dall’obiezione di un imprenditore…»',
        durata: 8,
        fai: function (S) {
            S.capitolo(1, 'Breve premessa|sul *merito creditizio*', '«La mia impresa è sana e la banca|mi conosce da vent’anni.»');
        }
    });

    G.scena({
        id: 'rapporto-diretto', cap: 1, chi: 'P', rif: 'Domanda 1',
        nome: 'Il rapporto diretto non basta più',
        quando: 'Pizzutelli: «Il rapporto diretto non basta più.»',
        fai: function (S) {
            S.occhiello('Perché una banca affida un’impresa');
            S.titolo('Il rapporto diretto *non basta più*');
            S.confronto(
                { tipo: 'no', etichetta: 'Ieri', icona: 'handshake', titolo: 'La persona', voci: ['Il rapporto diretto con il direttore', 'Le garanzie'] },
                { tipo: 'si', etichetta: 'Oggi', icona: 'network', titolo: 'La struttura', voci: ['Un assetto che produce documenti aggiornati', 'Non solo bilanci di verifica', 'Previsionali di business e di liquidità'] },
                { centro: 'arrow-right' }
            );
        }
    });

    G.scena({
        id: 'pratica-lascia-la-filiale', cap: 1, chi: 'N', rif: 'Domanda 1',
        nome: 'Quando la pratica lascia la filiale',
        quando: 'Napolitano: «…che cosa succede quando la pratica lascia la filiale…»',
        fai: function (S) {
            S.centro();
            S.occhiello('Quando la pratica lascia la filiale');
            S.titolo('Un modello di rating *non ha memoria personale*', { taglia: 'm' });
            S.flusso([
                { icona: 'store', titolo: 'La filiale', testo: 'Dove l’imprenditore è conosciuto' },
                { icona: 'building-2', titolo: 'L’ufficio crediti', testo: 'Che l’imprenditore non incontrerà mai' },
                { icona: 'calculator', titolo: 'Il modello di rating', testo: 'Legge numeri', colore: 'menta' }
            ], { larghezza: 380 });
            S.html('<div class="scorrono a-appari" ' + S.d() + ' data-rulli="' + S.t + ';0">48159 26307 41598 20736 15948 62073 91485 30627 74190</div>');
            S.passa(.8);
        }
    });

    G.scena({
        id: 'numeri-spendibili', cap: 1, chi: 'N', rif: 'Domanda 1',
        nome: 'La revisione rende i numeri spendibili con chiunque',
        quando: 'Napolitano: «Gli assetti producono quei numeri. La revisione aggiunge un passaggio: li rende spendibili con chiunque.»',
        fai: function (S) {
            S.fondo = 'destra';
            S.colonne('minmax(0, 1fr) 800px', function (S) {
                S.occhiello('Gli assetti producono i numeri');
                S.titolo('La revisione|li rende|*spendibili|con chiunque*', { taglia: 'l' });
            }, function (S) {
                S.ora(1.3);
                S.raggiera({ icona: 'badge-check', t: 'Numeri|verificati' }, [
                    { icona: 'landmark', t: 'La banca|di sempre' },
                    { icona: 'building-2', t: 'Una banca|nuova' },
                    { icona: 'truck', t: 'Un fornitore' },
                    { icona: 'user-check', t: 'Un socio|che entra' },
                    { icona: 'handshake', t: 'Un acquirente' }
                ], { larghezza: 800, altezza: 740, raggio: 280, dy: -20 });
            });
        }
    });

    G.scena({
        id: 'quanto-vale', cap: 1, chi: 'N', rif: 'Domanda 1',
        nome: 'Non «quanto costa», ma «quanto vale»',
        quando: 'Napolitano: «Quando non lo è, la domanda giusta non è “quanto costa”…»',
        fai: function (S) {
            S.fondo = 'centro';
            S.centro();
            S.occhiello('Quando la revisione non è obbligatoria');
            S.citazione('La domanda giusta non è ~«quanto costa»~,|ma *«quanto vale»* poter dimostrare|a chiunque che _i miei numeri sono veri_.', { virgolette: false });
        }
    });

    G.scena({
        id: 'sistema-adeguato', cap: 1, chi: 'P', rif: 'Domanda 2',
        nome: 'Quando un sistema amministrativo-contabile è adeguato',
        quando: 'Pizzutelli: «Le Norme di comportamento del collegio sindacale emesse dal CNDCEC descrivono un sistema amministrativo-contabile adeguato se permette…»',
        fai: function (S) {
            S.occhiello('Norme di comportamento del collegio sindacale · CNDCEC');
            S.titolo('Un sistema amministrativo-contabile|è *adeguato* se permette', { taglia: 'm' });
            S.elenco([
                { t: 'Una rilevazione completa, tempestiva e attendibile', s: 'dei fatti di gestione' },
                { t: 'Informazioni valide e utili per le scelte di gestione', s: 'e per la salvaguardia del patrimonio aziendale' },
                { t: 'Dati attendibili per l’informativa societaria' }
            ]);
            S.chiusa('Capire il fabbisogno finanziario dell’immediato futuro: _cash is king_.', { icona: 'crown' });
        }
    });

    G.scena({
        id: 'navigatore', cap: 1, chi: 'N', rif: 'Domanda 2',
        nome: 'Il navigatore: partenza sbagliata, destinazione sbagliata',
        quando: 'Napolitano: «Pensate a un navigatore…»',
        fai: function (S) {
            var t0;
            S.colonne('minmax(0, 1fr) 780px', function (S) {
                S.occhiello('Il navigatore');
                S.titolo('Partenza sbagliata?|*Destinazione|sbagliata*,|con grande|precisione.', { taglia: '' });
                t0 = S.t;
            }, function (S) {
                S.ora(1.2);
                var d = function (dt) { return 'style="--d:' + S.at(dt) + '"'; };
                var griglia = '';
                for (var x = 60; x < 780; x += 60) griglia += '<line x1="' + x + '" y1="0" x2="' + x + '" y2="600"/>';
                for (var y = 60; y < 600; y += 60) griglia += '<line x1="0" y1="' + y + '" x2="780" y2="' + y + '"/>';
                S.html('<svg class="disegno mappa a-zoom" ' + d(0) + ' viewBox="0 0 780 600">' +
                    '<defs><clipPath id="mappaRitaglio"><rect width="780" height="600" rx="28"/></clipPath></defs>' +
                    '<rect class="mappa-fondo" width="780" height="600" rx="28"/>' +
                    '<g clip-path="url(#mappaRitaglio)"><g class="mappa-griglia">' + griglia + '</g>' +
                    '<path class="mappa-strada" d="M-10 470 C 160 430, 250 520, 400 440 S 640 300, 800 330"/>' +
                    '<path class="mappa-strada" d="M210 -10 C 230 150, 330 260, 300 400 S 380 560, 360 620"/>' +
                    '<path class="mappa-strada" d="M520 -10 C 500 120, 600 220, 560 360 S 660 520, 640 620"/></g>' +
                    // il percorso giusto: dalla posizione vera all'obiettivo
                    '<path class="mappa-giusto a-traccia" pathLength="1" ' + d(.9) + ' d="M120 500 L 120 380 L 300 380 L 300 200 L 520 200 L 520 110 L 660 110"/>' +
                    // lo stesso percorso, calcolato da una posizione sbagliata
                    '<path class="mappa-sbagliato a-traccia" pathLength="1" style="--d:' + S.at(2.3) + ';--t:2.4s" d="M210 540 L 210 440 L 420 440 L 420 300 L 640 300 L 640 400 L 720 400"/>' +
                    '<g class="a-pop" ' + d(.5) + ' style="--d:' + S.at(.5) + ';transform-box:fill-box;transform-origin:50% 100%"><circle cx="120" cy="500" r="13" fill="#7DD3A0"/><circle cx="120" cy="500" r="26" fill="none" stroke="#7DD3A0" stroke-width="2" opacity=".5"/></g>' +
                    '<text class="a-appari t-titoli" ' + d(.7) + ' x="120" y="560" text-anchor="middle" font-size="22" font-weight="700" fill="#7DD3A0">Dove siete</text>' +
                    '<g class="a-pop" style="--d:' + S.at(1.9) + ';transform-box:fill-box;transform-origin:50% 100%"><circle cx="210" cy="540" r="13" fill="#FF8E7C"/><circle cx="210" cy="540" r="26" fill="none" stroke="#FF8E7C" stroke-width="2" opacity=".5"/></g>' +
                    '<text class="a-appari t-titoli" ' + d(2.1) + ' x="244" y="578" font-size="22" font-weight="700" fill="#FF8E7C">Dove il bilancio dice che siete</text>' +
                    '<g class="a-pop" style="--d:' + S.at(1.5) + ';transform-box:fill-box;transform-origin:50% 100%"><path d="M660 110 V 50 h 44 l -12 16 l 12 16 h -44" fill="#7DD3A0" stroke="#7DD3A0" stroke-width="3" stroke-linejoin="round"/><circle cx="660" cy="110" r="7" fill="#7DD3A0"/></g>' +
                    '<text class="a-appari t-titoli" ' + d(1.7) + ' x="640" y="92" text-anchor="end" font-size="22" font-weight="700" fill="#7DD3A0">L’obiettivo</text>' +
                    '<g class="a-pop" style="--d:' + S.at(4.5) + ';transform-box:fill-box;transform-origin:50% 50%"><circle cx="720" cy="400" r="22" fill="#FF8E7C"/><path d="M711 391 l 18 18 M729 391 l -18 18" stroke="#04101D" stroke-width="4" stroke-linecap="round"/></g>' +
                    '<text class="a-appari t-titoli" ' + d(4.7) + ' x="720" y="458" text-anchor="end" font-size="22" font-weight="700" fill="#FF8E7C">Dove arrivate</text>' +
                    '</svg>');
                S.passa(5.2);
            });
            S.chiusa('Gli assetti rendono i dati _tempestivi_; la verifica indipendente li rende _affidabili_.', { classe: 'mt3' });
        }
    });

    G.scena({
        id: 'errore-si-moltiplica', cap: 1, chi: 'N', rif: 'Domanda 2',
        nome: 'Il piano eredita l’errore e lo moltiplica',
        quando: 'Napolitano: «Dal 2021 le linee guida EBA chiedono alle banche di valutare la capacità di rimborso futura.»',
        fai: function (S) {
            S.colonne('minmax(0, 1fr) 800px', function (S) {
                S.occhiello('Linee guida EBA · dal 2021');
                S.titolo('La banca valuta|la *capacità|di rimborso futura*', { taglia: '' });
                S.sotto('Ogni previsione parte dall’ultimo bilancio. Se è sbagliato, il piano _eredita l’errore_ e lo moltiplica per tre o cinque anni.', { classe: 's' });
            }, function (S) {
                S.ora(1.4);
                var d = function (dt, altro) { return 'style="--d:' + S.at(dt) + (altro ? ';' + altro : '') + '"'; };
                var barre = '';
                [[70, 250], [170, 222], [270, 196]].forEach(function (b, i) {
                    barre += '<rect class="grafico-barra a-cresci" ' + d(.3 + i * .15, 'transform-box:fill-box') + ' x="' + b[0] + '" y="' + (470 - b[1]) + '" width="66" height="' + b[1] + '" rx="8"/>';
                });
                S.html('<svg class="disegno grafico" viewBox="0 0 800 560">' +
                    '<line class="grafico-asse a-traccia" pathLength="1" ' + d(0) + ' x1="40" y1="470" x2="780" y2="470"/>' +
                    barre +
                    '<text class="a-appari" ' + d(.8) + ' x="203" y="512" text-anchor="middle" font-size="22" fill="rgba(255,255,255,.7)">I bilanci</text>' +
                    '<line class="grafico-oggi a-traccia" pathLength="1" ' + d(1) + ' x1="366" y1="110" x2="366" y2="470"/>' +
                    '<text class="a-appari t-titoli" ' + d(1.2) + ' x="366" y="92" text-anchor="middle" font-size="22" font-weight="700" fill="#B9DAF7">ULTIMO BILANCIO</text>' +
                    // lo spicchio dell'errore, che si allarga anno dopo anno
                    '<path class="grafico-errore a-tendina" style="--d:' + S.at(2.6) + ';--t:2.2s" d="M366 274 L 740 96 L 740 330 Z"/>' +
                    '<path class="grafico-piano a-traccia" pathLength="1" style="--d:' + S.at(1.5) + ';--t:1.8s" d="M366 274 L 740 96"/>' +
                    '<path class="grafico-vero a-traccia" pathLength="1" style="--d:' + S.at(2.6) + ';--t:2s" d="M366 274 L 740 330"/>' +
                    '<circle class="a-pop" ' + d(1.4, 'transform-box:fill-box;transform-origin:50% 50%') + ' cx="366" cy="274" r="10" fill="#fff"/>' +
                    '<text class="a-appari t-titoli" ' + d(3) + ' x="752" y="88" text-anchor="end" font-size="26" font-weight="800" fill="#7DB8EE">Il piano</text>' +
                    '<text class="a-appari t-titoli" ' + d(4) + ' x="752" y="372" text-anchor="end" font-size="26" font-weight="800" fill="#FF8E7C">La realtà</text>' +
                    [1, 2, 3, 4, 5].map(function (a) {
                        var x = 366 + a * 74.8;
                        return '<line class="grafico-tacca a-appari" ' + d(1.6 + a * .22) + ' x1="' + x + '" y1="462" x2="' + x + '" y2="478"/>' +
                            '<text class="a-appari" ' + d(1.6 + a * .22) + ' x="' + x + '" y="512" text-anchor="middle" font-size="22" fill="rgba(255,255,255,.7)">+' + a + '</text>';
                    }).join('') +
                    '<text class="a-appari" ' + d(2.8) + ' x="555" y="546" text-anchor="middle" font-size="20" fill="rgba(255,255,255,.55)">anni di piano</text>' +
                    '</svg>');
                S.passa(4.6);
            });
        }
    });

    G.scena({
        id: 'fotografia-telecamera-progetto', cap: 1, chi: 'N', rif: 'Domanda 3',
        nome: 'Una fotografia, una telecamera e un progetto',
        quando: 'Napolitano: «Pensate a tre strumenti: una fotografia, una telecamera e un progetto.»',
        fai: function (S) {
            S.occhiello('Tre fonti, tre funzioni');
            S.titolo('Una *fotografia*, una *telecamera* e un *progetto*', { taglia: 'm' });
            S.schede([
                { icona: 'camera', etichetta: 'La fotografia', titolo: 'Il bilancio', testo: 'Completa, ma scattata una volta l’anno e consegnata mesi dopo' },
                { icona: 'video', etichetta: 'La telecamera', titolo: 'La Centrale Rischi', testo: 'Ogni mese registra come l’impresa usa i fidi: se sconfina, se rientra' },
                { icona: 'drafting-compass', etichetta: 'Il progetto', titolo: 'Le informazioni prospettiche', testo: 'Dicono dove l’impresa vuole andare, ma sono le meno verificabili' }
            ], { passo: .5 });
            S.chiusa('Le tre fonti devono raccontare _la stessa storia_.');
        }
    });

    G.scena({
        id: 'analista-crede-alla-telecamera', cap: 1, chi: 'N', rif: 'Domanda 3',
        nome: 'L’analista crede alla telecamera',
        quando: 'Napolitano: «Per un fido di cassa conta molto la telecamera; per un mutuo a sette anni conta il progetto…»',
        fai: function (S) {
            S.occhiello('Ogni banca ha i propri modelli interni');
            S.titolo('Il peso di ogni fonte *cambia con l’operazione*', { taglia: 'm' });
            S.schede([
                { icona: 'video', etichetta: 'Per un fido di cassa', titolo: 'Conta molto la telecamera' },
                { icona: 'drafting-compass', etichetta: 'Per un mutuo a sette anni', titolo: 'Conta il progetto', testo: 'ma solo se poggia su una ^fotografia nitida^' }
            ], { passo: .6 });
            S.passa(.3);
            S.html('<div class="chiusa banda a-sali" ' + S.d() + '><span class="rec"><i class="v-lampeggia"></i>REC</span>' +
                '<p>Bilancio «tutto bene», sconfinamenti ogni mese: ' + G.fmt('_l’analista crede alla telecamera_.', S.t + .9) + '</p></div>');
            S.passa(.8);
        }
    });

    G.scena({
        id: 'fatturato-non-e-liquidita', cap: 1, chi: 'P', rif: 'Domanda 4',
        nome: 'Il fatturato che cresce non è ancora liquidità',
        quando: 'Pizzutelli: «La crescita del fatturato non significa miglioramento dell’affidabilità finanziaria…»',
        fai: function (S) {
            S.centro();
            S.occhiello('Quando il fatturato cresce');
            S.titolo('Finché non diventa *liquidità*,|la società è *a metà del lavoro*', { taglia: 'm' });
            var t = S.t;
            S.html('<div class="binario" style="width:1500px">' +
                '<div class="binario-linea a-riga" style="--d:' + G.sec(t) + '"></div>' +
                '<div class="binario-pieno a-riga" style="--d:' + G.sec(t + .9) + ';--t:1.8s"></div>' +
                '<div class="binario-tappa a-pop" style="left:60px;--d:' + G.sec(t + .2) + '"><i>' + G.icona('package', t + .4) + '</i><b>La vendita</b></div>' +
                '<div class="binario-tappa a-pop" style="left:50%;--d:' + G.sec(t + 1.6) + '"><div class="binario-qui a-scendi" style="--d:' + G.sec(t + 2.5) + '">Il fatturato è qui</div><i>' + G.icona('receipt', t + 1.8) + '</i><b>La fattura</b><span>il fatturato cresce</span></div>' +
                '<div class="binario-tappa spenta a-pop" style="left:calc(100% - 60px);--d:' + G.sec(t + 3) + '"><i>' + G.icona('banknote', t + 3.2) + '</i><b>L’incasso</b><span>la liquidità</span></div>' +
                '</div>');
            S.passa(3.8);
            S.chiusa('Fatturato alla cieca: _indebitarsi per produrre_ senza sapere se i crediti si incassano.', { icona: 'triangle-alert', classe: 'mt4 ambra' });
        }
    });

    G.scena({
        id: 'fondo-di-garanzia-modello', cap: 1, chi: 'N', rif: 'Domanda 5',
        nome: 'Il modello del Fondo di Garanzia: tre moduli, una classe',
        quando: 'Napolitano: «Il modello del Fondo combina più moduli…»',
        fai: function (S) {
            S.occhiello('Il modello del Fondo di Garanzia');
            S.titolo('Tre moduli, *una classe da 1 a 5*', { taglia: 'm' });
            var t = S.t;
            var moduli = [
                ['file-text', 'Economico-finanziario', 'I bilanci'],
                ['activity', 'Andamentale', 'La Centrale Rischi'],
                ['gavel', 'Eventi pregiudizievoli', 'Protesti, ipoteche giudiziali, procedure']
            ].map(function (m, i) {
                var ti = t + i * .4;
                return '<div class="modulo vetro a-sx" style="--d:' + G.sec(ti) + '"><div class="tondo">' + G.icona(m[0], ti + .25) + '</div><div><b>' + m[1] + '</b><span>' + m[2] + '</span></div></div>';
            }).join('');
            var passi = [1, 2, 3, 4, 5].map(function (n, i) {
                return '<b class="a-pop" style="--d:' + G.sec(t + 2.5 + i * .22) + '">' + n + '</b>';
            }).join('');
            S.html('<div class="moduli"><div>' + moduli + '</div>' +
                '<svg class="imbuto" viewBox="0 0 150 360">' +
                '<path class="a-traccia" pathLength="1" style="--d:' + G.sec(t + 1.5) + '" d="M10 60 C 80 60, 70 180, 140 180"/>' +
                '<path class="a-traccia" pathLength="1" style="--d:' + G.sec(t + 1.65) + '" d="M10 180 L 140 180"/>' +
                '<path class="a-traccia" pathLength="1" style="--d:' + G.sec(t + 1.8) + '" d="M10 300 C 80 300, 70 180, 140 180"/>' +
                '<path class="a-traccia" pathLength="1" style="--d:' + G.sec(t + 2.1) + '" d="M126 166 L 140 180 L 126 194"/></svg>' +
                '<div class="scala vetro a-dx" style="--d:' + G.sec(t + 2.1) + '"><div class="scheda-etichetta">La classe di merito</div>' +
                '<div class="scala-passi">' + passi + '</div>' +
                '<div class="scala-nota a-sali" style="--d:' + G.sec(t + 4) + '">' + G.icona('ban', t + 4.1) + 'La 5, di regola, esclude dalla garanzia</div></div></div>');
            S.passa(4.8);
        }
    });

    G.scena({
        id: 'fondo-di-garanzia-criticita', cap: 1, chi: 'N', rif: 'Domanda 5',
        nome: 'Le tre criticità più frequenti, e che cosa dice un esito favorevole',
        quando: 'Napolitano: «Le criticità che vedo più spesso sono tre…»',
        fai: function (S) {
            S.occhiello('Fondo di Garanzia · Le criticità più frequenti');
            S.schede([
                { numero: '1', icona: 'scale', colore: 'ambra', titolo: 'Patrimonio netto troppo sottile', testo: 'rispetto ai debiti' },
                { numero: '2', icona: 'percent', colore: 'ambra', titolo: 'Oneri finanziari eccessivi', testo: 'assorbono troppo margine operativo' },
                { numero: '3', icona: 'activity', colore: 'ambra', titolo: 'Anomalie «tecniche»', testo: 'piccoli sconfinamenti ripetuti' }
            ], { passo: .5, classe: 'mt0' });
            S.sotto('Si possono correggere, ma serve ^tempo^: il modello legge più esercizi e più mesi di andamento.', { classe: 's' });
            S.passa(.6);
            S.chiusa('Esito favorevole: l’operazione è _ammissibile alla garanzia_. Non obbliga la banca a concedere il credito.', { banda: true, icona: 'info' });
        }
    });
})(window.NGBGrafiche);
