/* I sottopancia per l'inquadratura larga, con i tre relatori al tavolo: una targa sotto
   ciascuno (a sinistra Pizzutelli, al centro Miele, a destra Napolitano). C'è la versione
   con tutti e tre e quella con uno solo, nello stesso posto. Per i primi piani restano i
   sottopancia di scene/9-sottopancia.js. Fondo trasparente, da sovrapporre al video. */
(function (G) {
    'use strict';

    var POSTI = [['P', 'sx', 'a sinistra'], ['M', 'centro', 'al centro'], ['N', 'dx', 'a destra']];

    function targa(chi, posto, t) {
        var r = G.relatori[chi];
        return '<div class="targa ' + posto + '" style="--d:' + G.sec(t) + '"><i></i><div class="targa-testo">' +
            '<div class="targa-nome a-sx" style="--d:' + G.sec(t + .5) + '">' + G.esc(r.esteso || r.nome) + '</div>' +
            '<div class="targa-ruolo a-sx" style="--d:' + G.sec(t + .65) + '">' + G.esc(r.ruolo) + '</div></div></div>';
    }

    G.scena({
        id: 'sottopancia-tre-relatori', cap: 0, chi: 'M', tipo: 'alfa', rif: 'Sottopancia',
        nome: 'Sottopancia · I tre relatori (inquadratura larga)',
        quando: 'Sull’inquadratura larga, quando i tre relatori sono al tavolo: per esempio mentre Miele li presenta.',
        durata: 10,
        fai: function (S) {
            S.html(POSTI.map(function (p, i) { return targa(p[0], p[1], .2 + i * .3); }).join(''));
        }
    });

    POSTI.forEach(function (p) {
        var r = G.relatori[p[0]];
        G.scena({
            id: 'sottopancia-totale-' + r.nome.split(' ').pop().toLowerCase(), cap: 0, chi: p[0], tipo: 'alfa', rif: 'Sottopancia',
            nome: 'Sottopancia · ' + (r.esteso || r.nome) + ' (inquadratura larga, ' + p[2] + ')',
            quando: 'Sull’inquadratura larga, quando parla ' + r.nome + ': la targa compare sotto di lui, ' + p[2] + '.',
            durata: 8,
            fai: function (S) { S.html(targa(p[0], p[1], .2)); }
        });
    });
})(window.NGBGrafiche);
