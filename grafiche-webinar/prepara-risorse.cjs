#!/usr/bin/env node
// Prepara le risorse delle grafiche del webinar, una volta sola:
//   font/      i caratteri del sito (Montserrat e Inter, licenza OFL) in locale,
//              perche' le grafiche si generano anche senza rete;
//   icone.js   le icone al tratto usate nelle schede (Lucide, licenza ISC);
//   italia.js  il profilo dell'Italia (Natural Earth, pubblico dominio) e la
//              posizione delle citta' dei partecipanti.
//
// I file prodotti sono gia' nel repository: questo script serve solo quando
// si aggiunge un'icona o una citta'.
//
// Uso:  cd grafiche-webinar && npm install && node prepara-risorse.cjs
'use strict';

const fs = require('fs');
const path = require('path');

const qui = __dirname;
const trova = (pacchetto) => path.dirname(require.resolve(pacchetto + '/package.json'));

// ------------------------------------------------------------------ caratteri
fs.mkdirSync(path.join(qui, 'font'), { recursive: true });
const caratteri = [
    ['@fontsource-variable/montserrat', 'files/montserrat-latin-wght-normal.woff2', 'montserrat.woff2'],
    ['@fontsource-variable/inter', 'files/inter-latin-wght-normal.woff2', 'inter.woff2'],
    ['@fontsource-variable/inter', 'files/inter-latin-wght-italic.woff2', 'inter-corsivo.woff2'],
];
for (const [pacchetto, file, nome] of caratteri) {
    fs.copyFileSync(path.join(trova(pacchetto), file), path.join(qui, 'font', nome));
}

// ---------------------------------------------------------------------- icone
// il nome qui e' quello di Lucide (https://lucide.dev/icons)
const ICONE = `
activity alarm-clock arrow-down arrow-left-right arrow-right arrow-up arrow-up-right award badge-check ban
banknote bell-ring binoculars blocks book-open boxes briefcase building-2 calculator calendar calendar-check
calendar-clock calendar-days calendar-range camera chart-column chart-line chart-no-axes-combined chart-pie
check chevrons-right circle-alert circle-check circle-dollar-sign circle-help circle-x clipboard-check
clipboard-list clipboard-paste clock coins construction copy crown database drafting-compass equal equal-not
euro eye eye-off factory file-check-2 file-pen-line file-search file-spreadsheet file-text file-warning files
fingerprint flag folder folder-open gauge gavel globe hand-coins handshake hard-hat history hourglass info key
landmark layers leaf lightbulb link list-checks lock mail map map-pin megaphone merge message-circle-question
message-square-off mic milestone minus mouse-pointer-click navigation network notebook-pen octagon-alert
package pen-line pencil-ruler percent piggy-bank play plus presentation puzzle quote receipt refresh-cw repeat
rocket route scale scan-search scroll-text search send settings share-2 shield shield-alert shield-check
shield-off signature signpost split sprout stamp star store target telescope timer trending-down trending-up
triangle-alert truck undo-2 unlink user user-check user-cog users video volume-x wallet warehouse waypoints
workflow x zap
`.trim().split(/\s+/);

const cartellaIcone = path.join(trova('lucide-static'), 'icons');
const icone = {};
for (const nome of ICONE) {
    const file = path.join(cartellaIcone, nome + '.svg');
    if (!fs.existsSync(file)) throw new Error('Icona non trovata in Lucide: ' + nome);
    const dentro = fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>[\s\S]*$/, '');
    // pathLength="1": ogni tratto si puo' disegnare con la stessa animazione
    icone[nome] = dentro.replace(/\s*\/>/g, ' pathLength="1"/>').replace(/\s+/g, ' ').replace(/> </g, '><').trim();
}
fs.writeFileSync(path.join(qui, 'icone.js'),
    '// Generato da prepara-risorse.cjs: icone al tratto di Lucide (licenza ISC, https://lucide.dev).\n' +
    'window.NGB_ICONE = ' + JSON.stringify(icone, null, 0).replace(/","/g, '",\n"') + ';\n');

// --------------------------------------------------------------------- Italia
const { feature } = require('topojson-client');
const { geoMercator, geoPath } = require('d3-geo');
const mondo = JSON.parse(fs.readFileSync(path.join(trova('world-atlas'), 'countries-10m.json'), 'utf8'));
const italia = feature(mondo, mondo.objects.countries).features.find((f) => f.id === '380');
const L = 620, A = 760; // il riquadro della cartina, in punti
const proiezione = geoMercator().fitExtent([[10, 10], [L - 10, A - 10]], italia);
const tracciato = geoPath(proiezione).digits(1)(italia);

// le citta' dei partecipanti che hanno mandato una domanda: [longitudine, latitudine]
const CITTA = {
    "L'Aquila": [13.399, 42.350],
    'Catania': [15.087, 37.502],
    'Fano': [13.019, 43.843],
    'Milano': [9.190, 45.464],
    'Genova': [8.934, 44.407],
    'Besana in Brianza': [9.283, 45.701],
    'Roma': [12.496, 41.903],
    'Palau': [9.383, 41.180],
};
const citta = {};
for (const [nome, coordinate] of Object.entries(CITTA)) {
    citta[nome] = proiezione(coordinate).map((n) => Math.round(n * 10) / 10);
}
fs.writeFileSync(path.join(qui, 'italia.js'),
    '// Generato da prepara-risorse.cjs: profilo dell\'Italia da Natural Earth (pubblico dominio).\n' +
    'window.NGB_ITALIA = ' + JSON.stringify({ larghezza: L, altezza: A, tracciato, citta }) + ';\n');

console.log('Risorse pronte: font/ (%d file), icone.js (%d icone), italia.js (%d citta\')',
    caratteri.length, ICONE.length, Object.keys(citta).length);
