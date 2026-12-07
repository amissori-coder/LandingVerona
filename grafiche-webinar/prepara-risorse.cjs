#!/usr/bin/env node
// Prepara le risorse delle grafiche del webinar, una volta sola:
//   font/      i caratteri del sito (Montserrat e Inter, licenza OFL) in locale,
//              perche' le grafiche si generano anche senza rete;
//   icone.js   i pittogrammi a due toni usati nelle schede (Phosphor, licenza MIT);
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
// la cartella di un pacchetto installato (alcuni non lasciano leggere il loro package.json con require)
const trova = (pacchetto) => {
    try { return path.dirname(require.resolve(pacchetto + '/package.json')); } catch (e) { /* si cerca a mano */ }
    for (const base of module.paths) {
        if (fs.existsSync(path.join(base, pacchetto, 'package.json'))) return path.join(base, pacchetto);
    }
    throw new Error('Pacchetto non installato: ' + pacchetto + ' (npm install)');
};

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
// A sinistra il nome usato nelle scene, a destra il pittogramma di Phosphor che lo disegna
// (https://phosphoricons.com). Sono a due toni: un tratto e, sotto, un piano di colore.
const ICONE = {
    'activity': 'pulse', 'alarm-clock': 'alarm', 'arrow-down': 'arrow-down', 'arrow-left-right': 'arrows-left-right',
    'arrow-right': 'arrow-right', 'arrow-up': 'arrow-up', 'arrow-up-right': 'arrow-up-right', 'award': 'medal',
    'badge-check': 'seal-check', 'ban': 'prohibit', 'banknote': 'money', 'bell-ring': 'bell-ringing',
    'binoculars': 'binoculars', 'blocks': 'squares-four', 'book-open': 'book-open-text', 'boxes': 'package',
    'briefcase': 'briefcase', 'building-2': 'buildings', 'calculator': 'calculator', 'calendar': 'calendar-blank',
    'calendar-check': 'calendar-check', 'calendar-clock': 'clock-countdown', 'calendar-days': 'calendar-dots',
    'calendar-range': 'calendar-dots', 'camera': 'camera', 'chart-column': 'chart-bar',
    'chart-line': 'chart-line-up', 'chart-no-axes-combined': 'chart-line', 'chart-pie': 'chart-pie-slice',
    'check': 'check', 'chevrons-right': 'caret-double-right', 'circle-alert': 'warning-circle',
    'circle-check': 'check-circle', 'circle-dollar-sign': 'currency-eur', 'circle-help': 'question',
    'circle-x': 'x-circle', 'clipboard-check': 'clipboard-text', 'clipboard-list': 'clipboard-text',
    'clipboard-paste': 'clipboard', 'clock': 'clock', 'coins': 'coins', 'construction': 'barricade', 'copy': 'copy',
    'crown': 'crown', 'database': 'database', 'drafting-compass': 'compass-tool', 'equal': 'equals',
    'equal-not': 'not-equals', 'euro': 'currency-eur', 'eye': 'eye', 'eye-off': 'eye-slash', 'factory': 'factory',
    'file-check-2': 'certificate', 'file-pen-line': 'note-pencil', 'file-search': 'file-magnifying-glass',
    'file-spreadsheet': 'table', 'file-text': 'file-text', 'file-warning': 'file-x', 'files': 'files',
    'fingerprint': 'fingerprint', 'flag': 'flag', 'folder': 'folder', 'folder-open': 'folder-open', 'gauge': 'gauge',
    'gavel': 'gavel', 'globe': 'globe', 'hand-coins': 'hand-coins', 'handshake': 'handshake', 'hard-hat': 'hard-hat',
    'history': 'clock-counter-clockwise', 'hourglass': 'hourglass', 'info': 'info', 'key': 'key', 'landmark': 'bank',
    'layers': 'stack', 'leaf': 'leaf', 'lightbulb': 'lightbulb', 'link': 'link', 'list-checks': 'list-checks',
    'lock': 'lock', 'mail': 'envelope-simple', 'map': 'map-trifold', 'map-pin': 'map-pin', 'megaphone': 'megaphone',
    'merge': 'arrows-merge', 'message-circle-question': 'chat-circle-dots', 'message-square-off': 'chat-slash',
    'mic': 'microphone', 'milestone': 'signpost', 'minus': 'minus', 'mouse-pointer-click': 'cursor-click',
    'navigation': 'navigation-arrow', 'network': 'tree-structure', 'notebook-pen': 'notebook',
    'octagon-alert': 'warning-octagon', 'package': 'package', 'pen-line': 'pen-nib', 'pencil-ruler': 'pencil-ruler',
    'percent': 'percent', 'piggy-bank': 'piggy-bank', 'play': 'play', 'plus': 'plus',
    'presentation': 'presentation-chart', 'puzzle': 'puzzle-piece', 'quote': 'quotes', 'receipt': 'receipt',
    'refresh-cw': 'arrows-clockwise', 'repeat': 'repeat', 'rocket': 'rocket-launch', 'route': 'path',
    'scale': 'scales', 'scan-search': 'list-magnifying-glass', 'scroll-text': 'scroll', 'search': 'magnifying-glass',
    'send': 'paper-plane-tilt', 'settings': 'gear', 'share-2': 'share-network', 'shield': 'shield',
    'shield-alert': 'shield-warning', 'shield-check': 'shield-check', 'shield-off': 'shield-slash',
    'signature': 'signature', 'signpost': 'signpost', 'split': 'arrows-split', 'sprout': 'plant', 'stamp': 'stamp',
    'star': 'star', 'store': 'storefront', 'target': 'target', 'telescope': 'binoculars', 'timer': 'timer',
    'trending-down': 'trend-down', 'trending-up': 'trend-up', 'triangle-alert': 'warning', 'truck': 'truck',
    'undo-2': 'arrow-u-up-left', 'unlink': 'link-break', 'user': 'user', 'user-check': 'user-check',
    'user-cog': 'user-gear', 'users': 'users-three', 'video': 'video-camera', 'volume-x': 'speaker-x',
    'wallet': 'wallet', 'warehouse': 'warehouse', 'waypoints': 'graph', 'workflow': 'flow-arrow', 'x': 'x',
    'zap': 'lightning',
};
// i segni (spunte, frecce, piu' e meno...) non hanno un piano: si prendono nel peso forte
const SEGNI = new Set(`
arrow-down arrow-left-right arrow-right arrow-up arrow-up-right check chevrons-right equal equal-not merge minus
percent plus refresh-cw repeat split trending-down trending-up undo-2 x
`.trim().split(/\s+/));

const cartellaIcone = path.join(trova('@phosphor-icons/core'), 'assets');
const icone = {};
for (const [nome, disegno] of Object.entries(ICONE)) {
    const peso = SEGNI.has(nome) ? 'bold' : 'duotone';
    const file = path.join(cartellaIcone, peso, disegno + '-' + peso + '.svg');
    if (!fs.existsSync(file)) throw new Error('Pittogramma non trovato in Phosphor: ' + disegno + ' (per ' + nome + ')');
    const dentro = fs.readFileSync(file, 'utf8').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>[\s\S]*$/, '');
    // il piano di colore (in Phosphor e' il tracciato con opacity) prende la classe "piano"
    icone[nome] = dentro.replace(/<path d="([^"]+)" opacity="0\.2"\/>/g, '<path class="piano" d="$1"/>').trim();
    if (/opacity/.test(icone[nome])) throw new Error('Pittogramma con una struttura inattesa: ' + disegno);
}
fs.writeFileSync(path.join(qui, 'icone.js'),
    '// Generato da prepara-risorse.cjs: pittogrammi di Phosphor Icons (licenza MIT, https://phosphoricons.com).\n' +
    'window.NGB_ICONE = ' + JSON.stringify(icone, null, 0).replace(/","/g, '",\n"') + ';\n');

// --------------------------------------------------------------------- Italia
const { feature } = require('topojson-client');
const { geoMercator, geoPath } = require('d3-geo');
const mondo = JSON.parse(fs.readFileSync(path.join(trova('world-atlas'), 'countries-10m.json'), 'utf8'));
const italia = feature(mondo, mondo.objects.countries).features.find((f) => f.id === '380');
const L = 620, A = 760; // il riquadro della cartina, in punti
const proiezione = geoMercator().fitExtent([[10, 10], [L - 10, A - 10]], italia);
const tracciato = geoPath(proiezione).digits(1)(italia);

// le citta' che compaiono sulla cartina: [longitudine, latitudine]
const CITTA = {
    "L'Aquila": [13.399, 42.350],
    'Catania': [15.087, 37.502],
    'Fano': [13.019, 43.843],
    'Milano': [9.190, 45.464],
    'Genova': [8.934, 44.407],
    'Besana in Brianza': [9.283, 45.701],
    'Roma': [12.496, 41.903],
    'Palau': [9.383, 41.180],
    // le tappe di Next Generation Business (scheda del convegno di Milano)
    'Verona': [10.992, 45.438],
    'Napoli': [14.268, 40.852],
};
const citta = {};
for (const [nome, coordinate] of Object.entries(CITTA)) {
    citta[nome] = proiezione(coordinate).map((n) => Math.round(n * 10) / 10);
}
fs.writeFileSync(path.join(qui, 'italia.js'),
    '// Generato da prepara-risorse.cjs: profilo dell\'Italia da Natural Earth (pubblico dominio).\n' +
    'window.NGB_ITALIA = ' + JSON.stringify({ larghezza: L, altezza: A, tracciato, citta }) + ';\n');

console.log('Risorse pronte: font/ (%d file), icone.js (%d icone), italia.js (%d citta\')',
    caratteri.length, Object.keys(ICONE).length, Object.keys(citta).length);
