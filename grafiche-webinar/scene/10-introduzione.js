/* Introduzione · La parte iniziale di Sergio Miele: Revilaw, il convegno di Milano,
   come è cambiata la valutazione del merito creditizio, il webinar di oggi.

   Queste schede sono nate dopo la registrazione: i tempi interni seguono il parlato
   (ogni pezzo entra quando Miele lo dice, contando dall'ingresso indicato nel piano
   di montaggio). Per questo quasi tutte fissano i secondi con S.ora(). Stanno in fondo
   all'elenco, dal numero 127, per non cambiare i numeri delle altre. */
(function (G) {
    'use strict';

    var I = window.NGB_ITALIA;

    // la cartina dell'Italia che si disegna; dentro, i punti e le linee passati in "sopra"
    function cartina(sopra, larghezza) {
        return '<svg class="cartina" style="width:' + (larghezza || 460) + 'px" viewBox="0 0 ' + I.larghezza + ' ' + I.altezza + '">' +
            '<path class="terra" pathLength="1" d="' + I.tracciato + '"/>' + sopra + '</svg>';
    }
    function punto(citta, t, classe) {
        var p = I.citta[citta];
        return '<circle class="punto ' + (classe || '') + '" cx="' + p[0] + '" cy="' + p[1] + '" r="' + (classe === 'meta' ? 12 : 8) + '" style="--d:' + G.sec(t) + '"/>';
    }
    function nome(citta, t, dx, dy, ancora) {
        var p = I.citta[citta];
        return '<text class="citta a-appari" x="' + (p[0] + dx) + '" y="' + (p[1] + dy) + '" text-anchor="' + (ancora || 'start') + '" style="--d:' + G.sec(t) + '">' + citta + '</text>';
    }
    function tratta(da, a, t) {
        var p = I.citta[da], q = I.citta[a];
        return '<line class="tratta a-traccia" pathLength="1" x1="' + p[0] + '" y1="' + p[1] + '" x2="' + q[0] + '" y2="' + q[1] + '" style="--d:' + G.sec(t) + ';--t:.6s"/>';
    }
    // la striscia «in passato · poi · oggi», con il passo in corso acceso
    function tempi(quale) {
        return '<div class="tempi a-appari" style="--d:.5s">' + ['In passato', 'Poi', 'Oggi'].map(function (x, i) {
            return '<span class="' + (i < quale ? 'fatto' : i === quale ? 'ora' : '') + '">' + x + '</span>';
        }).join('') + '</div>';
    }

    G.scena({
        id: 'intro-revilaw-una-rete', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'Revilaw: una rete di professionisti, dal 2019',
        quando: 'Miele: «Revilaw nasce nel 2019 su iniziativa di Pier Luigi Sterzi, un commercialista di Verona…» (entra un secondo e mezzo prima)',
        durata: 20,
        fai: function (S) {
            S.centro();
            S.occhiello('Revilaw, per chi ancora non ci conosce');
            S.titolo('Una rete di professionisti, *dal 2019*', { taglia: 'm' });
            S.ora(1.5);
            S.flusso([
                { icona: 'map-pin', titolo: 'Nasce a Verona', testo: 'Nel 2019, su iniziativa di Pier Luigi Sterzi' },
                { icona: 'network', titolo: 'Una rete', testo: 'Contro la frammentazione degli studi: competenze, metodologie e formazione condivise' },
                { icona: 'building-2', titolo: 'Società per azioni', testo: 'Il progetto, nel tempo, è cresciuto', colore: 'menta' }
            ], { larghezza: 400, passo: 6.5 });
        }
    });

    G.scena({
        id: 'intro-oltre-130-professionisti', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'Oltre 130 commercialisti e revisori legali',
        quando: 'Miele: «Oggi la rete riunisce oltre 130 commercialisti e revisori legali presenti sul territorio nazionale.» (entra un secondo prima)',
        durata: 20,
        fai: function (S) {
            S.fondo = 'sinistra';
            S.colonne('470px minmax(0, 1fr)', function (S) {
                S.html(cartina(punto('Verona', 2.6, 'meta') + '<circle class="onda" cx="' + I.citta.Verona[0] + '" cy="' + I.citta.Verona[1] + '" r="13" style="--d:3s"/>' + nome('Verona', 3, 22, 8)));
            }, function (S) {
                S.ora(.8);
                S.occhiello('Oggi la rete riunisce');
                S.html('<div class="grande-n a-sali" ' + S.d() + '><small>oltre</small><span data-conta="0;130;' + (S.t + .3) + ';2.6;0">130</span></div>');
                S.ora(3.8);
                S.titolo('commercialisti e *revisori legali*', { taglia: 's' });
                S.ora(7);
                S.sotto('Presenti sul territorio nazionale.', { classe: 'mt1' });
                S.ora(12.5);
                S.elenco([
                    'Professionisti vicini alle esigenze dell’impresa',
                    'Un patrimonio più ampio di esperienze e specializzazioni'
                ], { fitto: true, icona: 'check', colore: 'menta', passo: 4, classe: 'mt2' });
            });
        }
    });

    G.scena({
        id: 'intro-valore-distintivo', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'Il valore distintivo: vicinanza alle PMI e rigore di una grande società',
        quando: 'Miele: «Il valore distintivo di Revilaw sta nel coniugare un rapporto di vicinanza alle PMI…»',
        durata: 20,
        fai: function (S) {
            S.occhiello('Il valore distintivo di Revilaw');
            S.titolo('Vicinanza alle PMI, *rigore di una grande società*', { taglia: 'm' });
            S.ora(3.2);
            S.confronto(
                { tipo: 'blu', etichetta: 'La vicinanza alle PMI', icona: 'handshake', titolo: 'Ascolto e comprensione', voci: ['Conosciamo da vicino le esigenze delle imprese', 'Dialoghiamo direttamente con chi le guida'] },
                { tipo: 'si', etichetta: 'Una grande società di consulenza', icona: 'building-2', titolo: 'Rigore ed efficienza', voci: ['Il metodo', 'Le competenze specialistiche', 'La capacità operativa di una struttura nazionale'] },
                { centro: 'plus', classe: 'p', attesa: 5.3 }
            );
        }
    });

    G.scena({
        id: 'intro-convegno-milano', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'Il convegno Next Generation Business: Milano, 26 febbraio 2027',
        quando: 'Miele: «…un’anticipazione del convegno Next Generation Business, che si terrà il 26 febbraio 2027 a Milano…» (entra a metà della frase)',
        durata: 20,
        fai: function (S) {
            S.fondo = 'sinistra';
            S.colonne('470px minmax(0, 1fr)', function (S) {
                S.html(cartina(
                    tratta('Verona', 'Roma', 17) + tratta('Roma', 'Napoli', 17.4) + tratta('Napoli', 'Milano', 17.8) +
                    punto('Verona', 16.4) + punto('Roma', 16.8) + punto('Napoli', 17.2) +
                    nome('Verona', 16.5, 20, 6) + nome('Roma', 16.9, -18, -10, 'end') + nome('Napoli', 17.3, 20, 8) +
                    '<circle class="onda" cx="' + I.citta.Milano[0] + '" cy="' + I.citta.Milano[1] + '" r="13" style="--d:7.4s"/>' +
                    punto('Milano', 7, 'meta') + nome('Milano', 7.3, -22, -14, 'end')));
            }, function (S) {
                S.ora(.8);
                S.occhiello('Il webinar di oggi è un’anticipazione');
                S.titolo('Next Generation|*Business*', { taglia: 'l' });
                S.ora(7);
                S.html('<div class="evento-data a-sali" ' + S.d() + '>Milano · 26 febbraio 2027</div>');
                S.ora(10.5);
                S.html('<div class="evento-luogo a-sali" ' + S.d() + '>' + G.icona('map-pin', S.t + .2) + '<span>Excelsior Hotel Gallia</span></div>');
                S.ora(16.2);
                S.sotto('Dopo le tappe di ^Verona^, ^Roma^ e ^Napoli^.', { classe: 'mt2 s' });
            });
        }
    });

    G.scena({
        id: 'intro-la-domanda-di-partenza', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'La domanda da cui nasce il progetto',
        quando: 'Miele: «Alla base di questo progetto c’è una domanda molto concreta…»',
        durata: 19.5,
        fai: function (S) {
            S.fondo = 'centro';
            S.centro();
            S.occhiello('Alla base di questo progetto, una domanda molto concreta');
            S.ora(4);
            S.citazione('Che cosa può fare un’impresa|per diventare *più solida* e, anche per questo,|*più credibile* agli occhi di chi deve finanziarla?', { virgolette: false, taglia: 'm', passo: .36 });
            S.ora(13.2);
            S.sotto('In altre parole: che cosa deve fare|per migliorare ^il proprio merito creditizio^.', { classe: 'mt3' });
        }
    });

    G.scena({
        id: 'intro-valutazione-ieri', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'Come si valutava il merito creditizio: l’andamento storico e le garanzie',
        quando: 'Miele: «Su questo tema nel corso degli ultimi decenni c’è stata una profonda evoluzione.» (entra due secondi dopo l’inizio della frase)',
        durata: 20,
        fai: function (S) {
            S.occhiello('La valutazione del merito creditizio · Una profonda evoluzione');
            S.html(tempi(0));
            S.ora(5);
            S.titolo('L’andamento storico *e le garanzie*', { taglia: 'm' });
            S.ora(9.3);
            S.elenco([
                { t: 'Un’attenta analisi dei bilanci', icona: 'file-search' },
                { t: 'Gli equilibri patrimoniali, economici e finanziari', icona: 'scale' },
                { t: 'Le garanzie, personali o reali', icona: 'lock' }
            ], { fitto: true, passo: 3.4, classe: 'mt2' });
        }
    });

    G.scena({
        id: 'intro-valutazione-poi', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'Poi: la capacità di rimborso',
        quando: 'Miele: «…nel corso dei decenni si è data sempre più importanza alla valutazione della capacità di rimborso…» (entra all’inizio della frase, su «e pur confermando»)',
        durata: 20,
        fai: function (S) {
            S.occhiello('La valutazione del merito creditizio · Una profonda evoluzione');
            S.html(tempi(1));
            S.ora(6.5);
            S.titolo('La capacità *di rimborso*', { taglia: 'm' });
            S.ora(12);
            S.elenco([
                { t: 'Non solo un risultato economico positivo', icona: 'trending-up' },
                { t: 'I flussi di cassa per ripagare il servizio del debito', s: 'Il capitale e gli interessi', icona: 'wallet' }
            ], { fitto: true, passo: 4, classe: 'mt2' });
        }
    });

    G.scena({
        id: 'intro-valutazione-oggi', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'Oggi: e se cambiano le condizioni?',
        quando: 'Miele: «…una patrimonializzazione adeguata, una redditività soddisfacente…» (la domanda finale arriva a 16 secondi, con il parlato)',
        durata: 20,
        fai: function (S) {
            S.occhiello('La valutazione del merito creditizio · Una profonda evoluzione');
            S.html(tempi(2));
            S.ora(1);
            S.html('<div class="etichetta a-sali mt1" ' + S.d() + '>Restano fondamentali</div>');
            S.ora(1.6);
            S.pillole([
                { t: 'Buon andamento storico', icona: 'history' },
                { t: 'Patrimonializzazione', icona: 'layers' },
                { t: 'Redditività', icona: 'trending-up' },
                { t: 'Flussi di cassa', icona: 'wallet' }
            ], { passo: .6, classe: 'mt1' });
            S.ora(11.2);
            S.html('<div class="etichetta a-sali mt3" ' + S.d() + '>A questi si aggiunge una domanda</div>');
            S.ora(16.3);
            S.citazione('Quanto è solida la capacità di rimborsare il debito,|*anche se cambiano le condizioni*|in cui l’impresa opera?', { virgolette: false, taglia: 'm', passo: .08 });
        }
    });

    G.scena({
        id: 'intro-rischi-esg', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'All’impresa si chiede di essere sostenibile: i rischi ESG',
        quando: 'Miele: «In altre parole, oggi all’impresa viene chiesto di essere sostenibile…» (entra un secondo dopo)',
        durata: 20,
        fai: function (S) {
            S.occhiello('Oggi all’impresa viene chiesto di essere sostenibile');
            S.titolo('Fronteggiare i rischi *ESG*', { taglia: 'm' });
            S.ora(11.5);
            S.schede([
                { icona: 'leaf', etichetta: 'E · Ambiente', titolo: 'I rischi climatici', testo: 'E quelli legati alle emissioni di CO₂', colore: 'menta' },
                { icona: 'hard-hat', etichetta: 'S · Sociale', titolo: 'Gli infortuni sul lavoro', testo: 'E i rischi legati ai rinnovi contrattuali' },
                { icona: 'network', etichetta: 'G · Governance', titolo: 'Gli adeguati assetti', testo: 'Un efficace controllo di gestione, un modello 231', colore: 'ambra' }
            ], { passo: 1.3 });
            S.ora(16.2);
            S.chiusa('Sono i rischi che possono compromettere _continuità, redditività e flussi di cassa_.', { classe: 'p', icona: 'shield-alert' });
        }
    });

    G.scena({
        id: 'intro-missione-revilaw', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'La missione di Revilaw: aiutare le imprese a costruire questa solidità',
        quando: 'Miele: «La missione di Revilaw è aiutare le imprese a costruire questa solidità.»',
        durata: 20,
        fai: function (S) {
            S.occhiello('La missione di Revilaw');
            S.titolo('Aiutare le imprese a *costruire questa solidità*', { taglia: 'm' });
            S.ora(4.3);
            S.confronto(
                { tipo: 'blu', etichetta: 'Gli adeguati assetti', icona: 'network', titolo: 'Organizzativi, amministrativi e contabili', voci: ['Individuano i rischi in anticipo', 'Chiariscono chi deve intervenire', 'E chi deve verificare se le misure funzionano'] },
                { tipo: 'si', etichetta: 'La revisione legale', icona: 'badge-check', titolo: 'Nel rispetto della sua indipendenza', voci: ['Contribuisce all’affidabilità del bilancio', 'Su cui la banca fonda parte delle proprie valutazioni'] },
                { centro: 'plus', classe: 'p', attesa: 12 }
            );
        }
    });

    G.scena({
        id: 'intro-dai-rischi-al-credito', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'Dai rischi governati a un miglior merito creditizio',
        quando: 'Miele: «Un’impresa che conosce i propri rischi, li governa e sa documentare come intenda garantire i flussi di cassa…»',
        durata: 20,
        fai: function (S) {
            S.centro();
            S.occhiello('Che cosa offre alla banca un’impresa così');
            S.titolo('Dai rischi governati *a un miglior merito creditizio*', { taglia: 'm' });
            S.ora(1.4);
            S.flusso([
                { icona: 'eye', titolo: 'Conosce i propri rischi' },
                { icona: 'shield-check', titolo: 'Li governa' },
                { icona: 'file-text', titolo: 'Sa documentare', testo: 'Come intende garantire i flussi di cassa' },
                { icona: 'landmark', titolo: 'Elementi più solidi', testo: 'Per valutare la capacità di rimborso', colore: 'menta' }
            ], { larghezza: 330, passo: 2.6 });
            S.ora(14.5);
            S.chiusa('Più credito, e a _condizioni di finanziamento più favorevoli_.', { icona: 'trending-up', classe: 'p mt4' });
        }
    });

    G.scena({
        id: 'intro-processo-irreversibile', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'La sostenibilità nella valutazione del credito: un processo irreversibile',
        quando: 'Miele: «L’integrazione della sostenibilità nella gestione dell’impresa e nella valutazione del credito dunque è oggi un processo irreversibile.»',
        durata: 20,
        fai: function (S) {
            S.fondo = 'centro';
            S.centro();
            S.ora(.6);
            S.citazione('L’integrazione della sostenibilità|nella gestione dell’impresa|e nella valutazione del credito|è oggi *un processo irreversibile*.', { virgolette: false, taglia: 'm', passo: .55 });
            S.ora(12.6);
            S.html('<div class="etichetta a-sali mt4" ' + S.d() + '>Poter illustrare le scelte che hanno reso l’impresa più solida</div>');
            S.ora(13.4);
            S.pillole([
                { t: 'Quando si chiede credito', icona: 'landmark' },
                { t: 'Con clienti e fornitori importanti', icona: 'handshake' },
                { t: 'Con gli investitori', icona: 'coins' }
            ], { taglia: 'g', passo: 1.2, classe: 'mt1' });
        }
    });

    G.scena({
        id: 'intro-linee-guida-eba', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'Le linee guida dell’Autorità Bancaria Europea',
        quando: 'Miele: «Le linee guida dell’autorità bancaria europea, che praticamente costituiscono la Bibbia per le banche di tutta Europa…»',
        durata: 20,
        fai: function (S) {
            S.occhiello('Autorità Bancaria Europea');
            S.titolo('Le linee guida *EBA*', { taglia: 'l' });
            S.ora(6);
            S.sotto('«La Bibbia» per le banche di tutta Europa: richiamano espressamente questi temi.', { classe: 'mt1' });
            S.ora(15.5);
            S.elenco([
                { t: 'Il bilancio rimane fondamentale', icona: 'file-text' },
                { t: 'Ma dentro una lettura che comprende le prospettive aziendali', icona: 'telescope' },
                { t: 'E la capacità di fronteggiare i rischi ambientali, sociali e di governance', icona: 'shield-check' }
            ], { fitto: true, passo: .9, classe: 'mt2' });
        }
    });

    G.scena({
        id: 'intro-programma-del-convegno', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'Il convegno di Milano: il confronto la mattina, gli incontri B2B il pomeriggio',
        quando: 'Miele: «Parleremo di adeguati assetti, continuità aziendale, revisione legale, sostenibilità…» (entra mezzo secondo prima)',
        durata: 20,
        fai: function (S) {
            S.occhiello('Milano, 26 febbraio 2027 · Imprese, professionisti, banche e operatori');
            S.titolo('Il convegno: *mattina e pomeriggio*', { taglia: 'm' });
            S.ora(1.5);
            S.schede([
                { icona: 'presentation', etichetta: 'La mattina', titolo: 'Il confronto', testo: 'Adeguati assetti, continuità aziendale, revisione legale, sostenibilità, modelli di organizzazione e di gestione' },
                { icona: 'handshake', etichetta: 'Il pomeriggio', titolo: 'Gli incontri B2B', testo: 'Le aziende approfondiscono le proprie esigenze con professionisti e operatori di diversi settori', colore: 'menta' }
            ], { passo: 15 });
        }
    });

    G.scena({
        id: 'intro-patrocinio-regione-lombardia', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'Il patrocinio di Regione Lombardia al convegno di Milano',
        quando: 'Miele: «La Regione Lombardia ha riconosciuto la rilevanza degli argomenti trattati nel convegno…»',
        nota: 'Solo testo, senza il marchio della Regione: ogni materiale con il marchio va prima autorizzato dalla Regione, e il patrocinio vale per il solo convegno di Milano.',
        durata: 20,
        fai: function (S) {
            S.fondo = 'centro';
            S.centro();
            S.occhiello('Il convegno di Milano · 26 febbraio 2027');
            S.ora(2);
            S.sotto('Riconosciute la rilevanza degli argomenti trattati|e la loro valenza formativa.', { classe: 'mt0' });
            S.ora(8.6);
            S.titolo('Con il patrocinio|di *Regione Lombardia*', { taglia: 'l', classe: 'mt3' });
            S.ora(14.2);
            S.sotto('Il motore economico del Paese, una delle aree|più dinamiche e strategiche dell’intera Europa.', { classe: 'mt3 s' });
        }
    });

    G.scena({
        id: 'intro-un-dialogo', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'Il webinar è impostato come un dialogo',
        quando: 'Miele: «Torniamo dunque al webinar: abbiamo scelto di impostare il webinar come un dialogo…»',
        durata: 20,
        fai: function (S) {
            S.centro();
            S.occhiello('Torniamo al webinar');
            S.ora(3);
            S.titolo('Impostato come *un dialogo*', { taglia: 'm' });
            S.ora(7);
            S.equazione([
                { icona: 'mic', etichetta: 'Le domande', t: 'Sergio Miele' },
                'arrow-right',
                { icona: 'users', etichetta: 'Le risposte', t: 'Vincenzo Napolitano|e Stefano Pizzutelli', s: 'Esperienze e punti di vista a confronto', largo: 1.6 }
            ], { passo: 1.5 });
            S.ora(16.3);
            S.chiusa('Indicazioni concrete e pragmatiche, per chi ogni giorno _deve decidere in azienda_.', { icona: 'target', classe: 'p mt3' });
        }
    });

    G.scena({
        id: 'intro-due-pilastri', cap: 0, chi: 'M', rif: 'Introduzione',
        nome: 'I due pilastri di oggi: adeguati assetti e revisione legale',
        quando: 'Miele: «Oggi ci concentreremo su due pilastri della struttura aziendale…»',
        durata: 20,
        fai: function (S) {
            S.occhiello('Oggi ci concentreremo su due pilastri della struttura aziendale');
            var p = function (t, t2, icona, colore, etichetta, titolo, testo, scopo) {
                return '<div class="pilastro vetro ' + colore + ' a-cresci" style="--d:' + G.sec(t) + ';--t:1.1s">' +
                    '<div class="a-appari" style="--d:' + G.sec(t + .6) + '"><div class="tondo">' + G.icona(icona, t + .7) + '</div>' +
                    '<div class="scheda-etichetta">' + etichetta + '</div><div class="scheda-titolo">' + titolo + '</div>' +
                    (testo ? '<p class="scheda-testo">' + testo + '</p>' : '') + '</div>' +
                    '<div class="pilastro-scopo a-sali" style="--d:' + G.sec(t2) + '">' + G.icona('arrow-right', t2 + .2) + '<span>' + scopo + '</span></div></div>';
            };
            S.html('<div class="pilastri">' +
                p(4.4, 10.4, 'network', '', 'Il primo', 'Gli adeguati assetti', 'Organizzativi, amministrativi e contabili', 'Governare meglio l’impresa') +
                p(8.4, 13, 'badge-check', 'menta', 'Il secondo', 'La revisione legale', '', 'Rendere più credibili le informazioni con cui si presenta all’esterno') +
                '</div>');
            S.ora(16.3);
            S.chiusa('È questo _il filo conduttore_ dell’incontro di oggi.', { classe: 'p' });
        }
    });
})(window.NGBGrafiche);
