/* I sottopancia: nome e ruolo di chi parla, con il fondo trasparente,
   da sovrapporre al video. */
(function (G) {
    'use strict';

    ['M', 'P', 'N'].forEach(function (chi) {
        var r = G.relatori[chi];
        var sigla = r.nome.split(' ').pop().toLowerCase();
        G.scena({
            id: 'sottopancia-' + sigla, cap: 0, chi: chi, tipo: 'alfa', rif: 'Sottopancia',
            nome: 'Sottopancia · ' + (r.esteso || r.nome),
            quando: 'La prima volta che parla ' + r.nome + ' (e ogni volta che serve ricordare chi è).',
            durata: 8,
            fai: function (S) {
                S.html('<div class="sottopancia"><div class="sottopancia-marchio"><span></span></div>' +
                    '<div class="sottopancia-testo"><div class="sottopancia-nome a-sx" style="--d:.7s">' + G.esc(r.esteso || r.nome) + '</div>' +
                    '<div class="sottopancia-ruolo a-sx" style="--d:.85s">' + G.esc(r.ruolo) + '</div></div></div>');
            }
        });
    });
})(window.NGBGrafiche);
