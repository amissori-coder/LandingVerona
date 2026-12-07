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
        id: 'dalla-contabilita-al-previsionale', cap: 2, chi: 'P', rif: 'Domanda 7',
        nome: 'Non si cresce destinando tutto alla produzione',
        quando: 'Pizzutelli: «Una qualsiasi azienda, magari fra i 5 e i 20 milioni di euro di fatturato, che è in crescita impetuosa…»',
        fai: function (S) {
            S.occhiello('PMI fra 5 e 20 milioni di fatturato, in crescita');
            S.titolo('Non si cresce *destinando tutto alla produzione*', { taglia: 'm' });
            S.confronto(
                { tipo: 'ambra', etichetta: 'Il rischio', icona: 'factory', titolo: 'Tutte le risorse alla produzione', testo: 'Senza un’organizzazione che segua la crescita, ci si trova in difficoltà' },
                { tipo: 'si', etichetta: 'Che cosa serve', icona: 'telescope', titolo: 'Previsioni attendibili', testo: 'Senza previsioni credibili nessuna azienda può più lavorare' },
                { centro: 'arrow-right' }
            );
            S.chiusa('Aziende più solide, e più solido _il sistema Paese_.', { icona: 'trending-up' });
        }
    });

    G.scena({
        id: 'caso-crescita-senza-assetti', cap: 2, chi: 'P', rif: 'Domanda 7',
        nome: 'Il caso: la filiale che cresce più in fretta dei suoi assetti',
        quando: 'Pizzutelli: «…è stata una crescita impetuosa da parte di un’azienda, una subsidiary in Italia di una nota azienda americana…»',
        fai: function (S) {
            S.centro();
            S.occhiello('Un caso concreto');
            S.titolo('Cresce in fretta, *ma gli assetti restano fermi*', { taglia: 'm' });
            S.flusso([
                { icona: 'globe', titolo: 'La filiale italiana', testo: 'Di un noto gruppo americano: arriva e comincia a produrre' },
                { icona: 'factory', titolo: 'Tutto sulla produzione', testo: 'Le risorse vanno a produzione e vendita, non agli assetti' },
                { icona: 'calculator', titolo: 'Solo il commercialista esterno', testo: 'Per la gestione contabile', colore: 'ambra' },
                { icona: 'triangle-alert', titolo: 'La crescita li travolge', testo: 'Non sono più in grado di gestire la situazione', colore: 'corallo' }
            ], { larghezza: 340, passo: 1.9 });
            S.chiusa('Un’azienda in crescita _non se lo può permettere_.', { icona: 'trending-up', classe: 'p mt4' });
        }
    });

    G.scena({
        id: 'separare-le-funzioni', cap: 2, chi: 'P', rif: 'Domanda 7',
        nome: 'Separare le funzioni è la base degli adeguati assetti',
        quando: 'Pizzutelli: «…non possono accentrare sia il potere di eseguire i pagamenti che quello di dirigere le registrazioni contabili: separare le funzioni è la base degli adeguati assetti.»',
        nota: 'Non usata: nella registrazione questo passaggio non c’è.',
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
        quando: 'Pizzutelli: «…la definizione che il codice della crisi di impresa dà della crisi è lo stato del debitore che rende probabile l’insolvenza…»',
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
            S.html('<div class="r mt3"><span class="c-velo a-sali" ' + S.d() + ' style="--d:' + S.at() + ';font-size:34px;font-weight:600">Strumenti non più riservati alle grandi aziende</span></div>');
            S.passa(.3);
            S.pillole([{ t: 'Budget di tesoreria', icona: 'wallet' }, { t: 'Liquidity plan', icona: 'chart-line' }, { t: 'Business plan', icona: 'map' }], { taglia: 'g', classe: 'mt1' });
        }
    });

    G.scena({
        id: 'segnali-ogni-mese', cap: 2, chi: 'P', rif: 'Domanda 9',
        nome: 'I segnali si raccolgono ogni mese',
        quando: 'Pizzutelli: «Non sono più segnali che possono semplicemente essere ritratti dalla contabilità aziendale.»',
        fai: function (S) {
            S.centro();
            S.occhiello('I segnali dell’art. 3, comma 4 del Codice della crisi');
            S.titolo('I segnali *non sono solo contabili*', { taglia: 'm' });
            S.flusso([
                { icona: 'clipboard-list', titolo: 'Raccogliere', testo: 'Dati extracontabili: i fornitori scaduti da oltre 90 giorni' },
                { icona: 'calculator', titolo: 'Controllare', testo: 'Il fuori fido con le banche, i debiti verso Inps, Inail e Agenzia delle Entrate' },
                { icona: 'users', titolo: 'Chi lo fa', testo: 'Amministrazione e controllo dell’azienda, insieme al commercialista' }
            ], { larghezza: 400 });
            S.html('<div class="r c mt3"><span class="pillola g menta a-pop" ' + S.d() + '>' + G.icona('repeat', S.t + .1) + 'Ogni mese</span></div>');
            S.passa(.6);
            S.chiusa('Senza questa analisi continua si rischia di _scivolare inconsapevolmente_ verso la crisi.', { icona: 'triangle-alert', classe: 'mt2 ambra p' });
        }
    });

    G.scena({
        id: 'flussi-di-cassa-prospettici', cap: 2, chi: 'P', rif: 'Domanda 10',
        nome: 'I flussi di cassa prospettici: la gestione caratteristica deve pagare anche il resto',
        quando: 'Pizzutelli: «La società deve comprendere quali siano le entrate e le uscite che derivano dalla gestione caratteristica…»',
        nota: 'Non usata: nella registrazione questo passaggio non c’è.',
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
        id: 'previsione-credibile', cap: 2, chi: 'P', rif: 'Domanda 10',
        nome: 'Quando una previsione è credibile: da 5 a 6,5 milioni',
        quando: 'Pizzutelli: «Faccio un esempio banale: se una società sono tre anni che fattura 5 milioni di euro…»',
        nota: 'Costruita sui tempi del parlato: il 6,5 arriva a 9,5 secondi, la prima riga a 11,3, la seconda a 17,8.',
        durata: 20,
        fai: function (S) {
            S.occhiello('Come si costruisce una previsione attendibile');
            S.titolo('La stessa previsione, *due assunzioni*', { taglia: 'm' });
            S.colonne('600px minmax(0, 1fr)', function (S) {
                var d = function (t) { return 'style="--d:' + G.sec(t) + '"'; };
                S.html('<svg class="barre mt2" viewBox="0 0 600 350">' +
                    '<line x1="10" y1="290" x2="590" y2="290" stroke="rgba(255,255,255,.35)" stroke-width="2"/>' +
                    [0, 1, 2].map(function (i) {
                        return '<rect class="b storico" ' + d(1.8 + i * .25) + ' x="' + (40 + i * 120) + '" y="110" width="92" height="180" rx="3"/>' +
                            '<text class="a-appari" ' + d(2.3 + i * .25) + ' x="' + (86 + i * 120) + '" y="96" text-anchor="middle" font-size="34" font-weight="800">5</text>';
                    }).join('') +
                    '<text class="a-appari" ' + d(2.6) + ' x="206" y="330" text-anchor="middle" font-size="23" font-weight="600" style="fill:rgba(255,255,255,.72)">tre anni a 5 milioni</text>' +
                    '<rect class="b piano" ' + d(9.5) + ' x="440" y="56" width="112" height="234" rx="3"/>' +
                    '<text class="a-pop" style="--d:' + G.sec(10.1) + ';transform-box:fill-box;transform-origin:50% 50%;fill:#EEBB5E" x="496" y="42" text-anchor="middle" font-size="46" font-weight="900">6,5</text>' +
                    '<text class="a-appari" ' + d(9.8) + ' x="496" y="330" text-anchor="middle" font-size="23" font-weight="600" style="fill:rgba(255,255,255,.72)">l’anno prossimo</text>' +
                    '</svg>');
            }, function (S) {
                S.ora(11.3);
                S.elenco([
                    { t: 'Stesso modello, stessi clienti, stesso mercato', s: 'La banca rimanda il business plan a casa', icona: 'circle-x', colore: 'corallo' },
                    { t: 'Un nuovo prodotto, già sviluppato, con gli ordini acquisiti', s: 'In quel caso siamo credibili', icona: 'circle-check', colore: 'menta' }
                ], { passo: 6.5, classe: 'mt0' });
            });
        }
    });

    G.scena({
        id: 'un-click-o-adeguati-assetti', cap: 2, chi: 'P', rif: 'Domanda 11',
        nome: 'La situazione infrannuale da portare in banca',
        quando: 'Pizzutelli: «…noi dobbiamo portare dati aggiornati, accompagnati da una previsione a 12 mesi…» (entra tre secondi prima)',
        fai: function (S) {
            S.occhiello('La situazione infrannuale da portare in banca');
            S.titolo('Che cosa preferirebbe *il direttore della banca?*', { taglia: 'm' });
            S.confronto(
                { tipo: 'no', etichetta: 'Quello che si è sempre fatto', icona: 'history', titolo: 'Un bilancio di verifica infrannuale', voci: ['Contabilità magari non aggiornata', 'Rimanenze stimate, senza alcuna verifica'] },
                { tipo: 'si', etichetta: 'Quello che serve', icona: 'file-check-2', titolo: 'Dati aggiornati', voci: ['Con le scritture di integrazione e rettifica', 'Una previsione a 12 mesi, almeno', 'Una relazione con le assunzioni'] },
                { centro: 'arrow-right', attesa: 2.2 }
            );
        }
    });

    G.scena({
        id: 'rettifiche-e-controlli', cap: 2, chi: 'N', rif: 'Domanda 11',
        nome: 'Situazione infrannuale: le rettifiche e i controlli che fanno la differenza',
        quando: 'Napolitano: «…cerchiamo di capire quali possono essere quelle che fanno la differenza, perché poi come revisore sono quelle che io più spesso vedo mancare nelle infrannuali…»',
        fai: function (S) {
            S.occhiello('Situazione infrannuale · Che cosa fa la differenza');
            S.colonne('minmax(0, 1.08fr) minmax(0, 1fr)', function (S) {
                S.riquadro('Le rettifiche', 'file-pen-line', function (S) {
                    S.elenco(['Ammortamenti', 'Ratei e risconti', 'Rimanenze da inventario', 'Fatture da ricevere', 'TFR e ferie maturate', 'Stima delle imposte'],
                        { fitto: true, icona: 'check', colore: 'menta', passo: .3 });
                });
            }, function (S) {
                S.riquadro('I controlli', 'scan-search', function (S) {
                    S.elenco(['Riconciliazione dei conti bancari', 'Confronto con la Centrale Rischi', 'Saldi dei principali clienti e fornitori', 'Confronto con lo stesso periodo dell’anno prima'],
                        { fitto: true, icona: 'check', passo: .3 });
                });
                S.html('<div class="chiusa banda a-sali mt2" style="--d:' + S.at() + ';font-size:30px">' + G.icona('badge-check', S.t + .2) + '<p>Per un’operazione importante: anche il ' + G.fmt('_parere del revisore_', S.t + .8) + '</p></div>');
                S.passa(.8);
            }).style.alignItems = 'start';
        }
    });

    G.scena({
        id: 'tribunale-di-cagliari', cap: 2, chi: 'P', rif: 'Domanda 11bis',
        nome: 'Il Tribunale di Cagliari sugli adeguati assetti',
        quando: 'Pizzutelli: «…che è un decreto del Tribunale di Cagliari interessantissimo…»',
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
        nome: 'Dalla denuncia all’azione di responsabilità',
        quando: 'Pizzutelli: «Che succede in questo caso? …C’è una denuncia al tribunale perché mancano gli adeguati assetti…»',
        nota: 'Il relatore cita l’articolo («2396-quater del codice civile, il vecchio 2409»): in scheda il numero non c’è.',
        fai: function (S) {
            S.centro();
            S.occhiello('Se gli adeguati assetti mancano');
            S.titolo('Dalla denuncia *all’azione di responsabilità*', { taglia: 'm' });
            S.flusso([
                { icona: 'megaphone', titolo: 'La denuncia', testo: 'Al tribunale, perché mancano gli adeguati assetti' },
                { icona: 'search', titolo: 'L’ispettore giudiziale', testo: 'Nominato dal tribunale: constata e riferisce' },
                { icona: 'user-cog', titolo: 'L’amministratore giudiziario', testo: 'Nominato dal tribunale: può agire contro gli amministratori' },
                { icona: 'scale', titolo: 'L’azione di responsabilità', testo: 'Gli amministratori rispondono con tutto il patrimonio', colore: 'corallo' }
            ], { larghezza: 330, passo: 1.7 });
            S.chiusa('Per l’amministratore non c’è un tetto: il limite è _il danno provocato alla società_.', { icona: 'triangle-alert', classe: 'p mt4 corallo' });
        }
    });

    G.scena({
        id: 'scudo-tre-punti-scoperti', cap: 2, chi: 'N', rif: 'Domanda 11bis',
        nome: 'La società di capitali è uno scudo, con tre punti scoperti',
        quando: 'Napolitano: «Il primo è quello più frequente e non passa dai tribunali, ed è la firma.» (entra due secondi e mezzo prima)',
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
                    { t: 'Chi amministra', s: 'Le scelte ragionevoli e informate sono protette; chi prosegue dopo una causa di scioglimento risponde del danno' },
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
                '<g class="a-pop" ' + d(.8, 'transform-box:fill-box;transform-origin:50% 100%') + '><rect x="96" y="98" width="230" height="88" rx="6" fill="#12406B" stroke="#7DB8EE" stroke-width="3"/><text x="211" y="153" font-size="32">I numeri</text></g>' +
                '<g class="a-pop" ' + d(1, 'transform-box:fill-box;transform-origin:50% 100%') + '><rect x="740" y="38" width="270" height="148" rx="6" fill="#3D3320" stroke="#F5C06A" stroke-width="3"/><text x="875" y="100" font-size="32">Le garanzie</text><text x="875" y="142" font-size="32">personali</text></g>' +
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
