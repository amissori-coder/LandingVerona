/* Apertura: il titolo del webinar e chi parla. */
(function (G) {
    'use strict';

    G.scena({
        id: 'titolo', cap: 0, chi: 'M', rif: 'Apertura',
        nome: 'Il titolo del webinar',
        quando: 'In apertura, sul saluto di Sergio Miele (o subito dopo la sigla).',
        durata: 10,
        fai: function (S) {
            S.cornice = 'no';
            S.fondo = 'centro';
            S.centro();
            S.html('<img class="apre-logo a-sfoca" style="--d:.3s" src="../assets/logo-revilaw-bianco.png" alt="Revilaw">');
            S.ora(1);
            S.html('<div class="apre-ngb a-sali" ' + S.d() + '>Next Generation Business <i></i> Webinar · 10 dicembre 2026</div>');
            S.passa(.35);
            S.titolo('Come migliorare|il *merito creditizio*', { taglia: 'xl' });
            S.sotto('Il ruolo del bilancio, della revisione legale|e degli adeguati assetti');
            S.passa(.2);
            S.pillole([
                { t: 'Bilancio', icona: 'file-text' },
                { t: 'Revisione legale', icona: 'scan-search' },
                { t: 'Adeguati assetti', icona: 'network' }
            ], { taglia: 'g', passo: .18 });
        }
    });

    G.scena({
        id: 'relatori', cap: 0, chi: 'M', rif: 'Apertura',
        nome: 'Conduttore e relatori',
        quando: 'Quando Sergio Miele presenta i relatori.',
        durata: 11,
        fai: function (S) {
            S.cornice = 'logo';
            S.fondo = 'basso';
            S.centro();
            S.occhiello('Conduttore e relatori');
            S.titolo('Un dialogo, *non una successione di relazioni*', { taglia: 'm' });
            var persone = [
                ['SM', 'Conduce', 'Sergio Miele', 'Responsabile marketing|e comunicazione Revilaw', 'menta'],
                ['SP', 'Relatore', 'Stefano Pizzutelli', 'Presidente del Comitato|Scientifico Revilaw', ''],
                ['VN', 'Relatore', 'Vincenzo A. Napolitano', 'Equity partner|Revilaw', '']
            ];
            var html = persone.map(function (p, i) {
                var t = S.t + i * .3;
                return '<div class="relatore vetro a-sali ' + p[4] + '" style="--d:' + G.sec(t) + '">' +
                    '<div class="monogramma"><svg viewBox="0 0 168 168"><circle class="m1" cx="84" cy="84" r="82"/>' +
                    '<circle class="m2" pathLength="1" cx="84" cy="84" r="82" style="--d:' + G.sec(t + .3) + '"/></svg><b>' + p[0] + '</b></div>' +
                    '<div class="scheda-etichetta">' + p[1] + '</div>' +
                    '<div class="relatore-nome">' + p[2] + '</div>' +
                    '<div class="relatore-ruolo">' + G.fmt(p[3]) + '</div></div>';
            }).join('');
            S.html('<div class="relatori">' + html + '</div>');
            S.passa(1.6);
        }
    });
})(window.NGBGrafiche);
