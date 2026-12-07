/* Conclusione · La sintesi finale e i saluti. */
(function (G) {
    'use strict';

    G.scena({
        id: 'conclusione', cap: 8, chi: 'M', rif: 'Conclusione',
        nome: 'Conclusione · Le idee da portarsi a casa',
        quando: 'Miele: «…prima di salutarci vi chiedo uno sforzo di sintesi…»',
        durata: 8.5,
        fai: function (S) {
            S.cornice = 'logo';
            S.fondo = 'centro';
            S.centro();
            S.occhiello('Conclusione · Sintesi finale');
            S.titolo('Le idee da|*portarsi a casa*', { taglia: 'xl' });
            S.sotto('Due o tre, per chi ci ha ascoltato questa sera.');
        }
    });

    G.scena({
        id: 'the-future-is-unwritten', cap: 8, chi: 'P', rif: 'Conclusione',
        nome: 'Joe Strummer: «The future is unwritten»',
        quando: 'Pizzutelli: «Guarda, mi viene in mente un grande cantante, uno dei miei idoli, che diceva che il futuro non è scritto…»',
        nota: 'Il relatore non fa il nome né cita la frase in inglese: la scheda li aggiunge (Joe Strummer, «The Future Is Unwritten»).',
        fai: function (S) {
            S.fondo = 'centro';
            S.centro();
            S.html('<div class="virgolette a-sali" ' + S.d() + ' style="--d:' + S.at() + ';margin:0 auto">“</div>');
            S.passa(.5);
            S.html('<p class="citazione-testo xl"><span class="cursore" data-scrivi="' + S.t + ';11">The future is unwritten.</span></p>');
            S.passa(2.6);
            S.html('<div class="citazione-chi" style="margin-top:26px"><i class="a-riga" ' + S.d() + '></i><span class="a-sx" ' + S.d(.15) + '><b>Joe Strummer</b></span></div>');
            S.passa(1);
            S.sotto('Il futuro non è ancora scritto.|Ma prevederlo in maniera attendibile, con assetti adeguati,|è il modo più diretto per costruire ^l’impresa del futuro^.', { classe: 'mt3' });
        }
    });

    G.scena({
        id: 'tre-idee-una-riga-ciascuna', cap: 8, chi: 'N', rif: 'Conclusione',
        nome: 'Le tre idee di Napolitano, tutte insieme',
        quando: 'Napolitano: «Lancio e lascio tre idee: la prima è che la banca compra il futuro…» (entra un secondo prima)',
        nota: 'In alternativa alle tre schede singole che seguono: le mostra tutte e tre, con i tempi del parlato (la seconda dopo 7,6 secondi, la terza dopo 16,2).',
        durata: 20,
        fai: function (S) {
            S.ora(.3);
            S.occhiello('Tre idee, una riga ciascuna');
            var idee = [
                ['La banca compra il futuro, ma lo misura *sul passato*', 'Il futuro lo costruiscono gli assetti; il passato deve essere vero.'],
                ['La revisione non cambia i numeri: *li rende credibili*', 'Ed è la credibilità che si traduce in tempi, condizioni e garanzie.'],
                ['Il tempo finisce *prima della cassa*', 'Chi vede presto ha molte strade; chi vede tardi ne ha poche.']
            ], t = S.t, quando = [0, 7.6, 16.2];
            S.html('<div class="idee">' + idee.map(function (x, i) {
                var q = t + quando[i];
                return '<div class="idea vetro a-sali" style="--d:' + G.sec(q) + '"><b>' + (i + 1) + '</b><div><div class="idea-t">' + G.fmt(x[0], q + .8) + '</div><div class="idea-s a-appari" style="--d:' + G.sec(q + .7) + '">' + x[1] + '</div></div></div>';
            }).join('') + '</div>');
            S.passa(14);
        }
    });

    [
        ['compra-il-futuro', 'La banca compra il futuro,|ma lo misura *sul passato*.', 'Il futuro lo costruiscono gli assetti;|il passato ^deve essere vero^.', '«La prima: la banca compra il futuro, ma lo misura sul passato.»'],
        ['li-rende-credibili-sintesi', 'La revisione non cambia i numeri:|*li rende credibili*.', 'Ed è la credibilità che si traduce|in ^tempi, condizioni e garanzie^.', '«La seconda: la revisione non cambia i numeri, li rende credibili.»'],
        ['prima-della-cassa', 'Il tempo finisce|*prima della cassa*.', 'Chi vede presto ha molte strade;|chi vede tardi ^ne ha poche^.', '«La terza: il tempo finisce prima della cassa.»']
    ].forEach(function (x, i) {
        G.scena({
            id: 'idea-' + (i + 1) + '-' + x[0], cap: 8, chi: 'N', rif: 'Conclusione',
            nome: 'Idea ' + (i + 1) + ' · ' + x[1].replace(/\*/g, '').replace(/\|/g, ' ').replace(/\.$/, ''),
            quando: 'Napolitano: ' + x[3],
            durata: 10,
            fai: function (S) {
                S.fondo = i === 1 ? 'destra' : i === 2 ? 'angolo' : 'sinistra';
                S.colonne('300px minmax(0, 1fr)', function (S) {
                    S.html('<div class="numerone"><span class="riga" style="display:block;overflow:hidden;padding:.04em .06em .1em 0"><span class="a-maschera" style="display:block;--d:.4s;--t:1.2s">' + (i + 1) + '</span></span></div>');
                }, function (S) {
                    S.ora(.9);
                    S.citazione(x[1], { virgolette: false });
                    S.sotto(x[2], { classe: 'mt3' });
                });
            }
        });
    });

    G.scena({
        id: 'grazie', cap: 8, chi: 'M', rif: 'Saluti',
        nome: 'Grazie · La scheda di chiusura',
        quando: 'Sui saluti finali di Sergio Miele.',
        durata: 10,
        fai: function (S) {
            S.cornice = 'no';
            S.fondo = 'centro';
            S.centro();
            S.html('<img class="apre-logo a-sfoca" style="--d:.3s" src="../assets/logo-revilaw-bianco.png" alt="Revilaw">');
            S.ora(1);
            S.html('<div class="grazie"><span class="riga" style="display:block;overflow:hidden;padding:.04em 0 .14em"><span class="a-maschera" style="display:block;--d:' + S.at() + ';--t:1.2s">' + G.fmt('*Grazie*') + '</span></span></div>');
            S.passa(1);
            S.sotto('Come migliorare il merito creditizio|Il ruolo del bilancio, della revisione legale e degli adeguati assetti');
            S.passa(.3);
            S.pillole([
                { t: 'Stefano Pizzutelli', icona: 'user' },
                { t: 'Vincenzo A. Napolitano', icona: 'user' },
                { t: 'Sergio Miele', icona: 'mic' }
            ], { taglia: 'g', passo: .2 });
            S.html('<div class="apre-ngb a-sali mt4" ' + S.d() + '>Next Generation Business <i></i> Webinar · 10 dicembre 2026</div>');
            S.passa(.5);
        }
    });
})(window.NGBGrafiche);
