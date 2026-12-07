/* Capitolo 3 · Continuità e raccordo con la revisione (domande 12-15). */
(function (G) {
    'use strict';

    // un quadrante con l'arco che avanza e la lancetta che gira
    function quadrante(t, frazione, giri) {
        var tacche = '';
        for (var i = 0; i < 12; i++) {
            var a = i * 30 * Math.PI / 180, r0 = i % 3 ? 84 : 78;
            tacche += '<line class="tacca" x1="' + (110 + r0 * Math.sin(a)).toFixed(1) + '" y1="' + (110 - r0 * Math.cos(a)).toFixed(1) +
                '" x2="' + (110 + 92 * Math.sin(a)).toFixed(1) + '" y2="' + (110 - 92 * Math.cos(a)).toFixed(1) + '"/>';
        }
        var durata = giri > 1 ? 3.2 : 1.9;
        return '<svg viewBox="0 0 220 220"><circle class="quadrante" cx="110" cy="110" r="100"/>' + tacche +
            '<circle class="arco" pathLength="1" cx="110" cy="110" r="100" transform="rotate(-90 110 110)" style="--d:' + G.sec(t) + ';--t:' + durata + 's;--resta:' + (1 - frazione).toFixed(3) + '"/>' +
            '<line class="lancia" x1="110" y1="110" x2="110" y2="38" style="--d:' + G.sec(t) + ';--t:' + durata + 's;--giro:' + Math.round(360 * (giri || frazione)) + 'deg"/>' +
            '<circle class="perno" cx="110" cy="110" r="9"/></svg>';
    }

    G.scena({
        id: 'capitolo-3', cap: 3, chi: 'M', rif: 'Apertura del capitolo 3',
        nome: 'Capitolo 3 · Continuità e raccordo con la revisione',
        quando: 'Miele: «Abbiamo visto come produrre e aggiornare le informazioni. Passiamo ora al loro utilizzo per valutare la continuità…»',
        durata: 8.5,
        fai: function (S) {
            S.capitolo(3, 'Continuità e raccordo|*con la revisione*', 'Come si usano le informazioni per valutare la continuità,|e il ruolo di chi deve verificarle.');
        }
    });

    G.scena({
        id: 'tre-norme-una-verifica', cap: 3, chi: 'P', rif: 'Domanda 12',
        nome: 'Tre norme, una verifica continua della continuità',
        quando: 'Pizzutelli: «Il principio contabile OIC 11 dice che in ogni bilancio gli amministratori devono valutare la continuità aziendale…»',
        fai: function (S) {
            S.occhiello('La continuità aziendale');
            S.titolo('Tre norme, *una verifica continua*', { taglia: 'm' });
            S.schede([
                { icona: 'book-open', etichetta: 'OIC 11', titolo: 'In ogni bilancio', testo: 'Gli amministratori valutano la continuità con un orizzonte di ^12 mesi^' },
                { icona: 'network', etichetta: 'Art. 2086 c.c.', titolo: 'Adeguati assetti', testo: 'Anche per ^rilevare tempestivamente^ la crisi' },
                { icona: 'scale', etichetta: 'Art. 2 Codice della crisi', titolo: 'Flussi di cassa prospettici', testo: 'Devono far fronte alle obbligazioni dei ^successivi dodici mesi^' }
            ], { passo: .9 });
            S.chiusa('Una verifica _continua_: non solo alla chiusura del bilancio.', { icona: 'repeat' });
        }
    });

    G.scena({
        id: 'attiva-tra-dodici-mesi', cap: 3, chi: 'P', rif: 'Domanda 12',
        nome: 'La prima domanda: «La mia azienda sarà ancora attiva tra 12 mesi?»',
        quando: 'Pizzutelli: «…non affideranno con facilità soggetti che non sono in grado di rispondere quantomeno alla prima domanda basica…»',
        fai: function (S) {
            S.fondo = 'sinistra';
            S.colonne('380px minmax(0, 1fr)', function (S) {
                S.anello(12, 'mesi', { passo: .2 });
            }, function (S) {
                S.ora(.8);
                S.occhiello('La prima domanda di chi affida');
                S.citazione('La mia azienda sarà ancora *attiva e funzionante* tra _12 mesi_?', { taglia: 'l', virgolette: false });
                S.sotto('Le banche non affidano con facilità chi non sa rispondere.', { classe: 'mt3' });
            });
        }
    });

    G.scena({
        id: 'tre-orologi', cap: 3, chi: 'N', rif: 'Domanda 12',
        nome: 'I tre orologi: amministratori, revisore, banca',
        quando: 'Napolitano: «Stefano ha descritto il primo orologio, quello degli amministratori… Io ne aggiungo altri due.»',
        fai: function (S) {
            S.centro();
            S.occhiello('Tre orizzonti temporali');
            S.titolo('Un solo documento, *tre lettori*', { taglia: 'm' });
            var o = [
                ['', 'Gli amministratori', 'Dodici mesi', 'Valutano la continuità e governano con la tesoreria', 1, 1],
                ['menta', 'Il revisore', 'Fino alla data|della relazione', 'Verifica che il loro giudizio sia appropriato', .38, 0],
                ['ambra', 'La banca', 'Fino all’ultima rata', 'Un mutuo a sette anni: sarà rimborsato tutto?', 1, 7]
            ];
            var t0 = S.t;
            S.html('<div class="orologi">' + o.map(function (x, i) {
                var t = t0 + i * 1.5;
                return '<div class="orologio vetro a-sali ' + x[0] + '" style="--d:' + G.sec(t) + '">' + quadrante(t + .4, x[4], x[5]) +
                    '<div class="scheda-etichetta">' + x[1] + '</div><div class="orologio-n">' + G.fmt(x[2]) + '</div><div class="orologio-s">' + x[3] + '</div></div>';
            }).join('') + '</div>');
            S.passa(5.4);
            S.chiusa('La _tesoreria a dodici mesi_ è la stessa per tutti e tre.', { icona: 'file-text', classe: 'mt3' });
        }
    });

    G.scena({
        id: 'giudizio-non-e-garanzia', cap: 3, chi: 'N', rif: 'Domanda 12',
        nome: 'Il giudizio del revisore: non una garanzia, ma un punto fermo',
        quando: 'Napolitano: «Le differenze vanno dette con chiarezza. Il giudizio del revisore non è una garanzia di continuità futura…»',
        fai: function (S) {
            S.occhiello('Il giudizio del revisore');
            S.titolo('Non una garanzia, ma *un punto fermo*', { taglia: 'm' });
            S.confronto(
                { tipo: 'no', etichetta: 'Che cosa non è', icona: 'circle-x', voci: ['Una garanzia di continuità futura', 'Una promessa di rimborso'] },
                { tipo: 'si', etichetta: 'Che cosa è', icona: 'circle-check', titolo: 'Un punto fermo', testo: 'Alla data della relazione, la rappresentazione degli amministratori è stata verificata' },
                { centro: '' }
            );
            S.chiusa('Per la banca è il _primo tassello_ della valutazione di lungo periodo.', { icona: 'puzzle' });
        }
    });

    G.scena({
        id: 'segnali-di-allarme', cap: 3, chi: 'P', rif: 'Domanda 13',
        nome: 'I segnali di allarme dell’art. 3, comma 4 del Codice della crisi',
        quando: 'Pizzutelli: «…rilevare tempestivamente i segnali di cui all’art. 3, comma 4 del codice della crisi: a) l’esistenza di debiti per retribuzioni…»',
        fai: function (S) {
            S.occhiello('Art. 3, comma 4 · Codice della crisi');
            S.titolo('I segnali che gli assetti *devono far vedere*', { taglia: 'm' });
            S.cifre([
                { a: 30, unita: 'giorni', etichetta: 'Retribuzioni', titolo: 'Debiti scaduti da almeno 30 giorni', testo: 'Per oltre la metà del monte retribuzioni mensile' },
                { a: 90, unita: 'giorni', etichetta: 'Fornitori', titolo: 'Debiti scaduti da almeno 90 giorni', testo: 'Per un importo superiore ai debiti non scaduti', colore: 'ambra' },
                { a: 60, unita: 'giorni', etichetta: 'Banche e intermediari', titolo: 'Esposizioni scadute o fuori fido da oltre 60 giorni', testo: 'Per almeno il 5% del totale delle esposizioni', colore: 'corallo' }
            ], { passo: 1.6 });
        }
    });

    G.scena({
        id: 'segnalazione-tempestiva', cap: 3, chi: 'P', rif: 'Domanda 13',
        nome: 'La segnalazione è tempestiva entro 60 giorni',
        quando: 'Pizzutelli: «Ricordiamo che il codice della crisi stabilisce che una segnalazione è tempestiva se interviene entro 60 giorni dalla conoscenza della crisi.»',
        nota: 'Può entrare qualche secondo prima, su «Se gli assetti funzionano e i sindaci ne constatano come per legge l’adeguatezza…».',
        fai: function (S) {
            S.fondo = 'sinistra';
            S.colonne('380px minmax(0, 1fr)', function (S) {
                S.anello(60, 'giorni', { passo: .18, classe: 'ambra' });
            }, function (S) {
                S.ora(.8);
                S.occhiello('La segnalazione della crisi · Art. 25-octies');
                S.titolo('È tempestiva *entro 60 giorni*|dalla conoscenza della crisi', { taglia: 's' });
                S.passa(.6);
                S.elenco([
                    { t: 'Se gli assetti funzionano', s: 'Organi di controllo e revisori hanno tutte le possibilità di segnalare', icona: 'circle-check', colore: 'menta' },
                    { t: 'Se gli assetti sono inadeguati', s: 'Emergono le responsabilità degli amministratori e, di conseguenza, di sindaci e revisori', icona: 'triangle-alert', colore: 'corallo' }
                ], { passo: 1.6, classe: 'mt2' });
            });
        }
    });

    G.scena({
        id: 'sindaco-e-revisore-due-strade', cap: 3, chi: 'N', rif: 'Domanda 13',
        nome: 'Sindaco e revisore: due strade verso la stessa segnalazione',
        quando: 'Napolitano: «…dal settembre 2024, con il correttivo-ter, l’obbligo di segnalare per iscritto agli amministratori riguarda anche il revisore legale…»',
        fai: function (S) {
            S.occhiello('Dal settembre 2024 · Correttivo-ter');
            S.titolo('Due strade diverse *verso lo stesso risultato*', { taglia: 'm' });
            var t = S.t;
            S.html('<div class="convergono">' +
                '<div class="convergono-da">' +
                '<div class="scheda vetro a-sx" style="--d:' + G.sec(t) + '"><div class="tondo g">' + G.icona('eye', t + .3) + '</div><div><div class="scheda-titolo">Il sindaco</div><p class="scheda-testo">Vigila sulla gestione e sugli assetti</p></div></div>' +
                '<div class="scheda vetro a-sx" style="--d:' + G.sec(t + 1.2) + '"><div class="tondo g">' + G.icona('calculator', t + 1.5) + '</div><div><div class="scheda-titolo">Il revisore</div><p class="scheda-testo">Arriva alla crisi dai numeri: la continuità, le conferme delle banche, gli scaduti</p></div></div>' +
                '</div>' +
                '<svg viewBox="0 0 200 428">' +
                '<path class="a-traccia" pathLength="1" style="--d:' + G.sec(t + .7) + '" d="M8 100 C 110 100, 90 214, 192 214"/>' +
                '<path class="a-traccia" pathLength="1" style="--d:' + G.sec(t + 1.9) + '" d="M8 328 C 110 328, 90 214, 192 214"/>' +
                '<path class="scorre" pathLength="1" style="--d:' + G.sec(t + 1.6) + '" d="M8 100 C 110 100, 90 214, 192 214"/>' +
                '<path class="scorre" pathLength="1" style="--d:' + G.sec(t + 2.8) + '" d="M8 328 C 110 328, 90 214, 192 214"/>' +
                '</svg>' +
                '<div class="convergono-a vetro a-zoom" style="--d:' + G.sec(t + 2.6) + '"><div class="tondo g menta" style="margin-bottom:22px">' + G.icona('send', t + 2.9) + '</div>' +
                '<div class="scheda-etichetta">Per iscritto</div><div class="scheda-titolo">La segnalazione agli amministratori</div>' +
                '<p class="scheda-testo">«Nell’esercizio delle rispettive funzioni»</p></div>' +
                '</div>');
            S.passa(4);
            S.chiusa('Collegio sindacale e revisore _si scambiano le informazioni_: lo prevede il codice civile.', { icona: 'arrow-left-right', classe: 'p mt3' });
        }
    });

    G.scena({
        id: 'il-tempo-finisce-prima-della-cassa', cap: 3, chi: 'N', rif: 'Domanda 13',
        nome: 'Il tempo finisce prima della cassa: marzo e novembre',
        quando: 'Napolitano: «Perché intervenire presto tutela l’impresa? Perché il tempo è la risorsa che finisce prima della cassa.»',
        fai: function (S) {
            S.occhiello('Perché intervenire presto tutela l’impresa');
            S.titolo('Il tempo è la risorsa che *finisce prima della cassa*', { taglia: 's' });
            var mesi = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'], t = S.t;
            S.html('<div class="mesi">' + mesi.map(function (m, i) {
                var acceso = i === 2 ? 'menta' : i === 10 ? 'corallo' : '';
                var quando = i === 2 ? t + 1 : t + 4.4;
                return '<div class="mese a-sali ' + acceso + (acceso ? ' acceso' : '') + '" style="--d:' + G.sec(t + i * .05) + '">' +
                    (acceso ? '<i class="a-pop" style="--d:' + G.sec(quando) + '"></i>' : '') + '<b>' + m + '</b></div>';
            }).join('') + '</div>');
            var d = function (dt) { return 'style="--d:' + G.sec(t + dt) + '"'; };
            function via(y, testo, dt, aperta) {
                var p = 'M40 110 C 150 110, 170 ' + y + ', 300 ' + y;
                if (aperta) return '<path class="a-traccia" pathLength="1" ' + d(dt) + ' d="' + p + '"/><circle class="a-pop" style="--d:' + G.sec(t + dt + .5) + ';transform-box:fill-box;transform-origin:50% 50%" cx="300" cy="' + y + '" r="9"/>' +
                    '<text class="a-sx" ' + d(dt + .45) + ' x="328" y="' + (y + 10) + '">' + testo + '</text>';
                return '<path class="chiusa-via a-traccia" pathLength="1" ' + d(dt) + ' d="' + p + '"/>' +
                    '<g class="croce a-pop" ' + d(dt + .6) + '><line x1="288" y1="' + (y - 12) + '" x2="312" y2="' + (y + 12) + '"/><line x1="312" y1="' + (y - 12) + '" x2="288" y2="' + (y + 12) + '"/></g>' +
                    '<text class="spenta a-sx" ' + d(dt + .45) + ' x="328" y="' + (y + 10) + '">' + testo + '</text>';
            }
            S.html('<div class="strade">' +
                '<div class="strada vetro menta a-sali" ' + d(1) + '><div class="scheda-etichetta">Vista a marzo</div><div class="scheda-titolo" style="font-size:36px">Lascia aperte molte strade</div>' +
                '<svg viewBox="0 0 800 220"><circle cx="40" cy="110" r="13"/>' + via(36, 'Rinegoziare', 1.6, true) + via(110, 'Ricapitalizzare', 2.1, true) + via(184, 'Composizione negoziata', 2.6, true) + '</svg></div>' +
                '<div class="strada vetro corallo a-sali" ' + d(4.4) + '><div class="scheda-etichetta">La stessa criticità, vista a novembre</div><div class="scheda-titolo" style="font-size:36px">Ne lascia poche</div>' +
                '<svg viewBox="0 0 800 220"><circle cx="40" cy="110" r="13"/>' + via(36, 'Strada chiusa', 5, false) + via(110, 'Strada chiusa', 5.4, false) + via(184, 'Una strada, forse', 5.8, true) + '</svg></div>' +
                '</div>');
            S.passa(7);
        }
    });

    G.scena({
        id: 'si-dimostra-con-le-date', cap: 3, chi: 'N', rif: 'Domanda 13',
        nome: 'La tempestività si dimostra con le date',
        quando: 'Napolitano: «Un consiglio operativo: ogni comunicazione rilevante va messa per iscritto e verbalizzata.»',
        durata: 9,
        fai: function (S) {
            S.fondo = 'centro';
            S.centro();
            S.html('<div class="tondo g a-pop" ' + S.d() + ' style="--d:' + S.at() + ';margin:0 auto 30px">' + G.icona('calendar-check', S.t + .2) + '</div>');
            S.passa(.4);
            S.occhiello('Un consiglio operativo');
            S.titolo('La tempestività|*si dimostra con le date*', { taglia: 'l' });
            S.sotto('Ogni comunicazione rilevante va messa ^per iscritto^ e ^verbalizzata^.|Non per difendersi.');
        }
    });

    G.scena({
        id: 'la-banca-avvisa-il-collegio', cap: 3, chi: 'P', rif: 'Domanda 15',
        nome: 'Art. 25-decies: la banca avvisa anche l’organo di controllo',
        quando: 'Pizzutelli: «L’articolo 25 decies del codice della crisi stabilisce che le banche e gli altri intermediari finanziari…»',
        fai: function (S) {
            S.centro();
            S.occhiello('Art. 25-decies · Codice della crisi');
            S.titolo('La banca avvisa anche *l’organo di controllo*', { taglia: 'm' });
            S.flusso([
                { icona: 'landmark', titolo: 'La banca comunica al cliente', testo: 'Variazioni peggiorative, sospensioni o revoche degli affidamenti' },
                { icona: 'bell-ring', titolo: 'Ne dà notizia al collegio', testo: 'Agli organi di controllo societari, se esistenti', colore: 'ambra' },
                { icona: 'megaphone', titolo: 'Il collegio reagisce', testo: 'Chiede notizie agli amministratori; può segnalare (art. 25‑octies)', colore: 'menta' }
            ], { larghezza: 440, passo: 1.2 });
            S.chiusa('Dopo la segnalazione di una banca, l’organo di controllo _non può restare inerte_.', { icona: 'circle-alert', classe: 'p mt4' });
        }
    });

    G.scena({
        id: 'il-revisore-non-resta-all-oscuro', cap: 3, chi: 'N', rif: 'Domanda 15',
        nome: 'Il revisore non resta all’oscuro',
        quando: 'Napolitano: «La comunicazione della banca… arriva all’organo di controllo, non al revisore esterno. Il revisore però non resta all’oscuro.»',
        fai: function (S) {
            S.occhiello('La comunicazione arriva all’organo di controllo, non al revisore esterno');
            S.titolo('Il revisore però *non resta all’oscuro*', { taglia: 'm' });
            S.schede([
                { icona: 'arrow-left-right', etichetta: 'Lo informa', titolo: 'Lo scambio con il collegio sindacale' },
                { icona: 'mail', etichetta: 'Lo vede nelle sue procedure', titolo: 'Le conferme scritte delle banche' },
                { icona: 'database', etichetta: 'Lo vede nelle sue procedure', titolo: 'La Centrale Rischi' }
            ], { passo: .8 });
            S.chiusa('E ne deve valutare _gli effetti sul bilancio_.', { icona: 'file-search' });
        }
    });

    G.scena({
        id: 'debito-da-medio-a-breve', cap: 3, chi: 'N', rif: 'Domanda 15',
        nome: 'Revoca o covenant violato: il debito a medio termine diventa a breve',
        quando: 'Napolitano: «Un esempio concreto: se una revoca o la violazione di un covenant rende il debito immediatamente esigibile…»',
        fai: function (S) {
            S.occhiello('Una revoca, o la violazione di un covenant');
            S.titolo('Il debito a medio termine *diventa a breve*', { taglia: 'm' });
            var t = S.t;
            S.html('<div class="scaffali">' +
                '<div class="scaffale vetro a-sx" style="--d:' + G.sec(t) + '"><div class="scheda-etichetta">Prima</div><div class="scaffale-titolo">Debiti a medio termine</div>' +
                '<div class="blocco va-via" style="--d:' + G.sec(t + 2.2) + '">' + G.icona('landmark', t + .5) + 'Il finanziamento</div></div>' +
                '<div class="scaffali-freccia a-pop" style="--d:' + G.sec(t + 2) + '">' + G.icona('arrow-right', t + 2.1) + '</div>' +
                '<div class="scaffale vetro corallo a-dx" style="--d:' + G.sec(t + .5) + '"><div class="scheda-etichetta">Dopo</div><div class="scaffale-titolo">Debiti a breve</div>' +
                '<div class="blocco vuoto"><div class="blocco arriva a-zoom" style="--d:' + G.sec(t + 2.6) + '">' + G.icona('zap', t + 2.9) + 'Immediatamente esigibile</div></div></div>' +
                '</div>');
            S.passa(4.2);
            S.pillole([
                { t: 'Cambia la classificazione', icona: 'layers' },
                { t: 'Cambiano gli indicatori', icona: 'gauge' },
                { t: 'Può cambiare il giudizio sulla continuità', icona: 'triangle-alert', colore: 'ambra' }
            ], { taglia: 'g', passo: .8, classe: 'mt3' });
            S.passa(1.2);
        }
    });
})(window.NGBGrafiche);
