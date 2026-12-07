/* Capitolo 2 · Adeguati assetti nella pratica (domande 6-11bis). */
(function (G) {
    'use strict';

    G.scena({
        id: 'capitolo-2', cap: 2, chi: 'M', rif: 'Apertura del capitolo 2',
        nome: 'Capitolo 2 · Adeguati assetti nella pratica',
        quando: 'Miele: «Per spiegare alla banca come rimborseremo, dobbiamo prima disporre delle informazioni per governare la nostra azienda.»',
        durata: 8.5,
        fai: function (S) {
            S.capitolo(2, 'Adeguati assetti|*nella pratica*', 'Prima di spiegare alla banca come rimborseremo,|servono le informazioni per governare l’azienda.');
        }
    });

    G.scena({
        id: 'dalla-contabilita-al-previsionale', cap: 2, chi: 'P', rif: 'Domanda 6',
        nome: 'Dalla sola contabilità al bilancio previsionale',
        quando: 'Pizzutelli: «…superare la fase della sola gestione della contabilità… e concentrare i suoi sforzi sulla costruzione di un sistema di bilancio previsionale.»',
        fai: function (S) {
            S.occhiello('PMI fra 5 e 20 milioni di fatturato');
            S.titolo('Dalla contabilità che *registra il passato*|a un sistema che *prevede*', { taglia: 'm' });
            S.confronto(
                { tipo: 'ambra', etichetta: 'Fin qui', icona: 'history', titolo: 'La sola contabilità', testo: 'Rileva i fatti di gestione dopo che sono avvenuti' },
                { tipo: 'si', etichetta: 'Il passo da fare', icona: 'telescope', titolo: 'Il bilancio previsionale', testo: 'Contabilità previsionale e un serio controllo di gestione' },
                { centro: 'arrow-right' }
            );
            S.chiusa('Non è un costo, ma un _investimento_: come un nuovo macchinario.', { icona: 'trending-up' });
        }
    });

    G.scena({
        id: 'caso-grande-appalto', cap: 2, chi: 'P', rif: 'Domanda 7',
        nome: 'Il caso: un grande appalto senza pianificazione della liquidità',
        quando: 'Pizzutelli: «Il caso concreto che mi viene in mente è una società che operava… nelle forniture per le grandi aziende municipalizzate…»',
        fai: function (S) {
            S.occhiello('Un caso concreto');
            S.titolo('Un grande appalto, *nessun piano della liquidità*', { taglia: 'm' });
            var t = S.t;
            S.html('<div class="corsie">' +
                '<div class="corsia a-sali" style="--d:' + G.sec(t) + '"><b>Pagamenti ai fornitori</b><div class="corsia-pista"><i class="corallo a-crescih" style="width:24%;--d:' + G.sec(t + .4) + '">tempi molto brevi</i>' +
                '<div class="corsia-vuoto a-tendina" style="left:24%;width:62%;--d:' + G.sec(t + 2.4) + '"><span>Il vuoto di cassa: costa oneri finanziari</span></div></div></div>' +
                '<div class="corsia a-sali" style="--d:' + G.sec(t + .5) + '"><b>Incassi dalle municipalizzate</b><div class="corsia-pista"><i class="azzurro a-crescih" style="width:86%;--d:' + G.sec(t + .9) + ';--t:1.8s">tempi molto più lunghi</i></div></div>' +
                '</div>');
            S.passa(3.4);
            t = S.t;
            S.html('<div class="tappe">' +
                '<div class="tappe-linea a-riga" style="--d:' + G.sec(t) + '"></div>' +
                '<div class="tappe-fatta a-riga" style="width:75%;--d:' + G.sec(t + .5) + ';--t:2.4s"></div>' +
                '<div class="tappa ambra a-pop" style="left:50%;--d:' + G.sec(t + 1.5) + '"><i></i><b>A metà fornitura</b><span>margini erosi dagli oneri finanziari</span></div>' +
                '<div class="tappa corallo a-pop" style="left:86%;--d:' + G.sec(t + 2.6) + '"><i></i><b>A tre quarti</b><span>recesso dal contratto, con penali</span></div>' +
                '<div class="tappa a-pop" style="left:6%;--d:' + G.sec(t + .3) + ';--acc:var(--azzurro)"><i></i><b>L’avvio</b><span>nessuna contabilità previsionale</span></div>' +
                '</div>');
            S.passa(3.4);
        }
    });

    G.scena({
        id: 'separare-le-funzioni', cap: 2, chi: 'P', rif: 'Domanda 7',
        nome: 'Separare le funzioni è la base degli adeguati assetti',
        quando: 'Pizzutelli: «…non possono accentrare sia il potere di eseguire i pagamenti che quello di dirigere le registrazioni contabili: separare le funzioni è la base degli adeguati assetti.»',
        fai: function (S) {
            S.centro();
            S.occhiello('L’intervento più difficile da far accettare');
            S.titolo('*Separare le funzioni* è la base|degli adeguati assetti', { taglia: '' });
            S.equazione([
                { icona: 'banknote', etichetta: 'Una funzione', t: 'Eseguire|i pagamenti' },
                'unlink',
                { icona: 'notebook-pen', etichetta: 'Un’altra funzione', t: 'Dirigere le registrazioni|contabili' }
            ], { passo: .6 });
            S.chiusa('Mai tutte e due _nelle stesse mani_.', { icona: 'user-cog', classe: 'mt3' });
        }
    });

    G.scena({
        id: 'definizione-di-crisi', cap: 2, chi: 'P', rif: 'Domanda 8 (e ancora 10 e 12)',
        nome: 'La definizione di crisi: i flussi di cassa dei dodici mesi',
        quando: 'Pizzutelli: «Se la crisi è definita dalla legge come lo stato del debitore che rende probabile l’insolvenza…»',
        nota: 'Pizzutelli ripete la stessa definizione nelle domande 10 e 12: la scheda si può riusare.',
        fai: function (S) {
            S.colonne('minmax(0, 1fr) 420px', function (S) {
                S.occhiello('La crisi, secondo il Codice della crisi');
                S.citazione('Lo stato del debitore che rende probabile l’insolvenza e che si manifesta con l’inadeguatezza dei *flussi di cassa prospettici* a far fronte alle obbligazioni nei successivi _dodici mesi_.', { taglia: 'm', passo: .075 });
            }, function (S) {
                S.ora(1.6);
                var spicchi = '';
                for (var i = 0; i < 12; i++) {
                    var a0 = (i * 30 - 90 + 2.2) * Math.PI / 180, a1 = ((i + 1) * 30 - 90 - 2.2) * Math.PI / 180, r = 170;
                    spicchi += '<path class="spicchio" style="--d:' + S.at(.4 + i * .26) + '" d="M' + (200 + r * Math.cos(a0)).toFixed(1) + ' ' + (200 + r * Math.sin(a0)).toFixed(1) +
                        ' A ' + r + ' ' + r + ' 0 0 1 ' + (200 + r * Math.cos(a1)).toFixed(1) + ' ' + (200 + r * Math.sin(a1)).toFixed(1) + '"/>';
                }
                S.html('<svg class="dodici a-zoom" ' + S.d() + ' viewBox="0 0 400 400"><circle class="binario12" cx="200" cy="200" r="170"/>' + spicchi +
                    '<text x="200" y="222" text-anchor="middle" font-size="150" font-weight="900" letter-spacing="-6">' +
                    '<tspan data-conta="0;12;' + (S.t + .4) + ';3.1;0">12</tspan></text>' +
                    '<text x="200" y="278" text-anchor="middle" font-size="34" font-weight="700" fill="#B9DAF7" letter-spacing="6">MESI</text></svg>');
                S.passa(3.6);
            });
            S.html('<div class="r mt3"><span class="c-velo a-sali" ' + S.d() + ' style="--d:' + S.at() + ';font-size:34px;font-weight:600">Per misurarli servono</span></div>');
            S.passa(.3);
            S.pillole([{ t: 'Budget', icona: 'chart-column' }, { t: 'Piano di tesoreria', icona: 'wallet' }, { t: 'Indicatori', icona: 'gauge' }], { taglia: 'g', classe: 'mt1' });
        }
    });

    G.scena({
        id: 'segnali-ogni-mese', cap: 2, chi: 'P', rif: 'Domanda 9',
        nome: 'I segnali si raccolgono ogni mese',
        quando: 'Pizzutelli: «I segnali che consentono di intercettare tempestivamente la crisi non sono solo contabili.»',
        fai: function (S) {
            S.centro();
            S.occhiello('Dai segnali al controllo operativo');
            S.titolo('I segnali *non sono solo contabili*', { taglia: 'm' });
            S.flusso([
                { icona: 'clipboard-list', titolo: 'Raccogliere', testo: 'Dati extracontabili: i fornitori scaduti da oltre 90 giorni' },
                { icona: 'calculator', titolo: 'Calcolare', testo: 'I segnali, e i debiti verso Inps, Inail e Agenzia delle Entrate' },
                { icona: 'zap', titolo: 'Reagire', testo: 'Subito, a ogni anomalia', colore: 'ambra' }
            ], { larghezza: 400 });
            S.html('<div class="r c mt3"><span class="pillola g menta a-pop" ' + S.d() + '>' + G.icona('repeat', S.t + .1) + 'Ogni mese, in amministrazione</span></div>');
            S.passa(.6);
            S.chiusa('Ogni ritardo espone la società al _default_ e gli amministratori alla _responsabilità_.', { icona: 'triangle-alert', classe: 'mt2 ambra p' });
        }
    });

    G.scena({
        id: 'flussi-di-cassa-prospettici', cap: 2, chi: 'P', rif: 'Domanda 10',
        nome: 'I flussi di cassa prospettici: la gestione caratteristica deve pagare anche il resto',
        quando: 'Pizzutelli: «La società deve comprendere quali siano le entrate e le uscite che derivano dalla gestione caratteristica…»',
        fai: function (S) {
            S.occhiello('Una previsione attendibile dei flussi di cassa');
            S.titolo('Il saldo della gestione caratteristica|*basta a pagare il resto?*', { taglia: 'm' });
            S.equazione([
                { icona: 'arrow-down', colore: 'menta', etichetta: 'Gestione caratteristica', t: 'Le entrate' },
                'minus',
                { icona: 'arrow-up', colore: 'corallo', etichetta: 'Gestione caratteristica', t: 'Le uscite' },
                'equal',
                { icona: 'wallet', t: 'Il saldo', s: 'ciò che resta' },
                'arrow-right',
                { icona: 'calendar-clock', colore: 'ambra', etichetta: 'Deve coprire', t: 'Le rate dei mutui|e di una rottamazione', largo: 1.5 }
            ], { passo: .4 });
            S.chiusa('Senza una struttura adeguata è difficile avere _dati attendibili_.', { classe: 'mt3' });
        }
    });

    G.scena({
        id: 'previsione-attendibile', cap: 2, chi: 'N', rif: 'Domanda 10',
        nome: 'Come si capisce se una previsione è attendibile',
        quando: 'Napolitano: «Io aggiungo come si capisce se è attendibile.»',
        fai: function (S) {
            S.occhiello('Come si capisce se una previsione è attendibile');
            S.colonne('minmax(0, 1fr) minmax(0, 1fr)', function (S) {
                S.riquadro('Prima prova: le previsioni passate', 'history', function (S) {
                    S.html('<p class="scheda-testo a-sali" ' + S.d() + ' style="--d:' + S.at() + ';font-size:32px">Ogni anno budget e consuntivo a confronto, con gli scostamenti spiegati.</p>');
                    S.passa(.5);
                    S.html('<p class="frase a-sali mt2" ' + S.d() + '>È un ' + G.fmt('_archivio di credibilità_.', S.t + .7) + '<br><span class="c-velo" style="font-size:32px;font-weight:600">La banca lo nota.</span></p>');
                    S.passa(.9);
                });
            }, function (S) {
                S.passa(.4);
                S.riquadro('Seconda prova: i dati storici', 'chart-column', function (S) {
                    var d = function (dt) { return 'style="--d:' + S.at(dt) + '"'; };
                    S.html('<svg class="barre mt1" viewBox="0 0 720 330">' +
                        '<line x1="20" y1="290" x2="700" y2="290" stroke="rgba(255,255,255,.35)" stroke-width="2"/>' +
                        '<rect class="b storico" ' + d(.2) + ' x="60" y="150" width="96" height="140" rx="10"/>' +
                        '<rect class="b storico" ' + d(.35) + ' x="190" y="130" width="96" height="160" rx="10"/>' +
                        '<rect class="b storico" ' + d(.5) + ' x="320" y="142" width="96" height="148" rx="10"/>' +
                        '<line class="soglia a-traccia" pathLength="1" ' + d(.9) + ' x1="40" y1="130" x2="440" y2="130"/>' +
                        '<text class="a-appari" ' + d(1.2) + ' x="238" y="112" text-anchor="middle" font-size="28" font-weight="800" fill="#B9DAF7">mai sopra l’8%</text>' +
                        '<text class="a-appari" ' + d(.8) + ' x="238" y="324" text-anchor="middle" font-size="22" fill="rgba(255,255,255,.7)" font-weight="600">ultimi tre bilanci</text>' +
                        '<rect class="b piano" ' + d(1.7) + ' x="520" y="50" width="120" height="240" rx="10"/>' +
                        '<text class="a-pop" style="--d:' + S.at(2.4) + ';transform-box:fill-box;transform-origin:50% 50%" x="580" y="36" text-anchor="middle" font-size="46" font-weight="900" fill="#F5C06A">12%</text>' +
                        '<text class="a-appari" ' + d(1.9) + ' x="580" y="324" text-anchor="middle" font-size="22" fill="rgba(255,255,255,.7)" font-weight="600">il piano</text>' +
                        '</svg>');
                    S.passa(2.8);
                });
            }).style.alignItems = 'start';
            S.chiusa('Serve una _spiegazione documentata_, non un auspicio.', { classe: 'mt3' });
        }
    });

    G.scena({
        id: 'un-click-o-adeguati-assetti', cap: 2, chi: 'P', rif: 'Domanda 11',
        nome: 'Bilancio di verifica o situazione infrannuale: un click o adeguati assetti',
        quando: 'Pizzutelli: «Poniamoci una semplice domanda: io sono il direttore della banca…»',
        fai: function (S) {
            S.occhiello('La situazione infrannuale da portare in banca');
            S.titolo('Che cosa preferirebbe *il direttore della banca?*', { taglia: 'm' });
            S.confronto(
                { tipo: 'no', etichetta: 'Basta un click', icona: 'mouse-pointer-click', titolo: 'Un bilancio di verifica al 30 giugno', voci: ['Dati non aggiornati', 'Rimanenze stimate alla buona, su un foglio attaccato'] },
                { tipo: 'si', etichetta: 'Ci vogliono adeguati assetti', icona: 'network', titolo: 'Un bilancio infrannuale', voci: ['Scritture di integrazione e rettifica', 'Budget finanziario a 12 mesi', 'Relazione con le assunzioni di piano'] },
                { centro: 'o' }
            );
        }
    });

    G.scena({
        id: 'rettifiche-e-controlli', cap: 2, chi: 'N', rif: 'Domanda 11',
        nome: 'Situazione infrannuale: le rettifiche e i controlli che fanno la differenza',
        quando: 'Napolitano: «Vediamo quali fanno la differenza, perché sono quelle che vedo mancare più spesso…»',
        fai: function (S) {
            S.occhiello('Situazione infrannuale · Che cosa fa la differenza');
            S.colonne('minmax(0, 1.08fr) minmax(0, 1fr)', function (S) {
                S.riquadro('Le rettifiche', 'file-pen-line', function (S) {
                    S.elenco(['Ammortamenti del periodo', 'Ratei e risconti', 'Rimanenze: inventario o stima documentata', 'Fatture da ricevere e da emettere', 'TFR e ferie maturate', 'Stima delle imposte', 'Svalutazione dei crediti'],
                        { fitto: true, icona: 'check', colore: 'menta', passo: .3 });
                });
            }, function (S) {
                S.riquadro('I controlli', 'scan-search', function (S) {
                    S.elenco(['Riconciliazione dei conti bancari', 'Confronto con la Centrale Rischi', 'Saldi dei principali clienti e fornitori', 'Confronto con lo stesso periodo dell’anno prima'],
                        { fitto: true, icona: 'check', passo: .3 });
                });
                S.html('<div class="chiusa banda a-sali mt2" style="--d:' + S.at() + ';font-size:30px">' + G.icona('badge-check', S.t + .2) + '<p>Per un’operazione rilevante: la ' + G.fmt('_revisione contabile limitata_', S.t + .8) + '</p></div>');
                S.passa(.8);
            }).style.alignItems = 'start';
        }
    });

    G.scena({
        id: 'tribunale-di-cagliari', cap: 2, chi: 'P', rif: 'Domanda 11bis',
        nome: 'Il Tribunale di Cagliari sugli adeguati assetti',
        quando: 'Pizzutelli: «C’è un interessantissimo decreto del tribunale di Cagliari…» (la frase in scheda arriva a «Ritiene il Tribunale che altrettanto…»)',
        fai: function (S) {
            S.fondo = 'angolo';
            S.html('<div class="r" style="margin-bottom:30px"><div class="tondo a-pop" ' + S.d() + '>' + G.icona('gavel', S.t + .2) + '</div><div class="occhiello mt0" style="margin-bottom:0"><span class="a-sx" ' + S.d(.15) + '>Tribunale di Cagliari · Il decreto sugli adeguati assetti</span></div></div>');
            S.passa(.5);
            S.citazione('«…altrettanto _(se non più) grave_ sia la mancata adozione di adeguati assetti di una impresa in situazione di *equilibrio economico finanziario*.»', { virgolette: false, taglia: 'm' });
            S.sotto('Gli assetti servono a evitare che l’impresa ^scivoli inconsapevolmente^ verso la crisi.', { classe: 'mt3' });
        }
    });

    G.scena({
        id: 'amministratore-giudiziario', cap: 2, chi: 'P', rif: 'Domanda 11bis',
        nome: 'Dalla denunzia all’azione di responsabilità',
        quando: 'Pizzutelli: «Se non ci sono adeguati assetti il Tribunale, su denunzia di un socio o del collegio sindacale, può arrivare a nominare un amministratore giudiziario…»',
        nota: 'Sul copione c’è «art. 2396 quater c.c.»: in scheda non ho messo il numero dell’articolo (vedi le note).',
        fai: function (S) {
            S.centro();
            S.occhiello('Se gli adeguati assetti mancano');
            S.titolo('Dalla denunzia *all’azione di responsabilità*', { taglia: 'm' });
            S.flusso([
                { icona: 'megaphone', titolo: 'La denunzia', testo: 'Di un socio o del collegio sindacale' },
                { icona: 'gavel', titolo: 'Il Tribunale', testo: 'Nomina un amministratore giudiziario' },
                { icona: 'user-cog', titolo: 'L’amministratore giudiziario', testo: 'Costruisce gli adeguati assetti' },
                { icona: 'scale', titolo: 'L’azione di responsabilità', testo: 'L’amministratore risponde con tutto il suo patrimonio', colore: 'corallo' }
            ], { larghezza: 330, passo: .7 });
            S.chiusa('«Non è terrorismo, è il _codice civile_.»', { icona: false, classe: 'mt4' });
        }
    });

    G.scena({
        id: 'scudo-tre-punti-scoperti', cap: 2, chi: 'N', rif: 'Domanda 11bis',
        nome: 'La società di capitali è uno scudo, con tre punti scoperti',
        quando: 'Napolitano: «La società di capitali è uno scudo. Ma ha almeno tre punti scoperti…»',
        fai: function (S) {
            S.fondo = 'sinistra';
            S.colonne('500px minmax(0, 1fr)', function (S) {
                var d = function (dt) { return 'style="--d:' + S.at(dt) + '"'; };
                var falla = function (x, y, n, dt) {
                    return '<circle class="alone" cx="' + x + '" cy="' + y + '" r="30" ' + d(dt + .4) + '/><circle class="falla" cx="' + x + '" cy="' + y + '" r="30" ' + d(dt) + '/><text x="' + x + '" y="' + (y + 12) + '" ' + d(dt + .2) + '>' + n + '</text>';
                };
                S.html('<svg class="scudo" viewBox="0 0 400 470">' +
                    '<path class="sagoma" pathLength="1" ' + d(.2) + ' d="M200 20 L 370 78 V 230 C 370 330 300 410 200 450 C 100 410 30 330 30 230 V 78 Z"/>' +
                    '<path class="dentro" pathLength="1" ' + d(.2) + ' d="M200 62 L 332 106 V 230 C 332 308 278 372 200 406 C 122 372 68 308 68 230 V 106 Z"/>' +
                    falla(126, 168, 1, 2.6) + falla(282, 232, 2, 4.4) + falla(182, 338, 3, 6.2) + '</svg>');
            }, function (S) {
                S.occhiello('La società di capitali');
                S.titolo('È uno *scudo*.|Ma ha tre punti scoperti.', { taglia: 'm' });
                S.ora(2.6);
                S.elenco([
                    { t: 'La firma', s: 'Con una fideiussione, per quel debito lo scudo non esiste più' },
                    { t: 'Chi amministra', s: 'Risponde se non si è messo in condizione di sapere, o se va avanti come se niente fosse' },
                    { t: 'Il socio', s: 'Atti dannosi decisi o autorizzati, socio unico, beni ricevuti in liquidazione' }
                ], { colore: 'corallo', passo: 1.8, classe: 'mt2' });
            });
        }
    });

    G.scena({
        id: 'fiducia-e-garanzie', cap: 2, chi: 'N', rif: 'Domanda 11bis',
        nome: 'Meno la banca si fida dei numeri, più chiede garanzie personali',
        quando: 'Napolitano: «…un bilancio credibile conviene prima di tutto a chi garantisce: meno la banca si fida dei numeri, più chiede garanzie personali.»',
        fai: function (S) {
            S.centro();
            S.occhiello('Un bilancio credibile conviene a chi garantisce');
            S.titolo('Meno la banca *si fida dei numeri*,|più chiede *garanzie personali*', { taglia: 'm' });
            var d = function (dt, altro) { return 'style="--d:' + S.at(dt) + (altro ? ';' + altro : '') + '"'; };
            S.html('<svg class="altalena" viewBox="0 0 1100 440">' +
                '<path class="perno a-pop" ' + d(.2, 'transform-box:fill-box;transform-origin:50% 100%') + ' d="M550 196 L 610 330 H 490 Z"/>' +
                '<g class="trave" ' + d(1.3) + '>' +
                '<line class="asse a-traccia" pathLength="1" ' + d(.4) + ' x1="150" y1="190" x2="950" y2="190"/>' +
                '<g class="a-pop" ' + d(.8, 'transform-box:fill-box;transform-origin:50% 100%') + '><rect x="96" y="98" width="230" height="88" rx="16" fill="#12406B" stroke="#7DB8EE" stroke-width="3"/><text x="211" y="153" font-size="32">I numeri</text></g>' +
                '<g class="a-pop" ' + d(1, 'transform-box:fill-box;transform-origin:50% 100%') + '><rect x="740" y="38" width="270" height="148" rx="16" fill="#3D3320" stroke="#F5C06A" stroke-width="3"/><text x="875" y="100" font-size="32">Le garanzie</text><text x="875" y="142" font-size="32">personali</text></g>' +
                '</g>' +
                '<g class="a-sali" ' + d(2.4) + '><path d="M211 296 V 372 M185 346 L 211 372 L 237 346" fill="none" stroke="#FF8E7C" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><text x="211" y="424" font-size="32" style="fill:#FF8E7C">meno fiducia</text></g>' +
                '<g class="a-sali" ' + d(2.8) + '><path d="M875 372 V 296 M849 322 L 875 296 L 901 322" fill="none" stroke="#F5C06A" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><text x="875" y="424" font-size="32" style="fill:#F5C06A">più richieste</text></g>' +
                '</svg>');
            S.passa(3.4);
        }
    });

    G.scena({
        id: 'chi-ha-la-documentazione', cap: 2, chi: 'N', rif: 'Domanda 11bis',
        nome: 'Ha la meglio chi ha la documentazione',
        quando: 'Napolitano: «La lezione pratica, dal mio punto di vista, è una: in tutte queste vicende ha la meglio chi ha la documentazione.»',
        fai: function (S) {
            S.fondo = 'centro';
            S.centro();
            S.occhiello('La lezione pratica');
            S.titolo('Ha la meglio|*chi ha la documentazione*', { taglia: 'l' });
            S.pillole([
                { t: 'Verbali', icona: 'scroll-text' },
                { t: 'Situazioni periodiche', icona: 'calendar-range' },
                { t: 'Piani', icona: 'map' },
                { t: 'Segnalazioni con le date', icona: 'calendar-check' },
                { t: 'Un bilancio verificato', icona: 'badge-check', colore: 'menta' }
            ], { taglia: 'g', passo: .3, classe: 'mt4' });
        }
    });
})(window.NGBGrafiche);
