#!/usr/bin/env node
// La cartella da dare a chi monta: le grafiche che il piano di montaggio usa, la guida
// con i minuti, la tabella per Excel. La registrazione non c'entra: resta dov'è.
//
//   GUIDA AL MONTAGGIO.pdf     come si fa e, video per video, dove entra ogni grafica
//   piano-di-montaggio.csv     la stessa tabella, con i timecode
//   mp4/  jpg/  alfa/          le schede animate, le immagini ferme, i sottopancia
//   slide-16x9.pdf             le schede ferme da sfogliare
//   LEGGIMI.txt                da dove cominciare
//
// Va lanciato per ultimo, dopo genera.cjs, catalogo.cjs --usate e montaggio.cjs.
//
// Uso:  node consegna.cjs "<cartella di destinazione>"
'use strict';

const fs = require('fs');
const path = require('path');

const USCITA = path.join(__dirname, 'out');
const destinazione = process.argv[2];
if (!destinazione) { console.error('Manca la cartella di destinazione:  node consegna.cjs "<cartella>"'); process.exit(1); }
const DOVE = path.resolve(destinazione);

const piano = JSON.parse(fs.readFileSync(path.join(__dirname, 'montaggio.json'), 'utf8'));
const generate = JSON.parse(fs.readFileSync(path.join(USCITA, 'scaletta.json'), 'utf8'));
const reg = Object.assign({ larghezza: 1920, altezza: 1080, fps: 25 }, piano.registrazione);
const usate = generate.scene.filter((s) => !piano.non_usate.includes(s.file.slice(0, 3)));

// che cosa va copiato: [da, a]
const copie = [];
const mancanti = [];
const prendi = (da, a) => { if (fs.existsSync(da)) copie.push([da, path.join(DOVE, a)]); else mancanti.push(path.relative(__dirname, da)); };
for (const s of usate) {
    if (s.tipo === 'alfa') for (const e of ['.mov', '.webm', '.png']) prendi(path.join(USCITA, 'alfa', s.file + e), path.join('alfa', s.file + e));
    else {
        prendi(path.join(USCITA, 'mp4', s.file + '.mp4'), path.join('mp4', s.file + '.mp4'));
        prendi(path.join(USCITA, 'jpg', s.file + '.jpg'), path.join('jpg', s.file + '.jpg'));
    }
}
prendi(path.join(USCITA, 'piano-di-montaggio.pdf'), 'GUIDA AL MONTAGGIO.pdf');
prendi(path.join(__dirname, 'montaggio.csv'), 'piano-di-montaggio.csv');
prendi(path.join(USCITA, 'slide-16x9.pdf'), 'slide-16x9.pdf');
if (mancanti.length) {
    console.error('Mancano %d file (vanno generati prima):\n  %s', mancanti.length, mancanti.slice(0, 12).join('\n  ') + (mancanti.length > 12 ? '\n  …' : ''));
    process.exit(1);
}

// le grafiche di una consegna precedente non devono restare in mezzo alle nuove
for (const c of ['mp4', 'jpg', 'alfa']) {
    const cartella = path.join(DOVE, c);
    fs.mkdirSync(cartella, { recursive: true });
    for (const f of fs.readdirSync(cartella)) if (/^\d{3}-.+\.(mp4|jpg|mov|webm|png)$/.test(f)) fs.unlinkSync(path.join(cartella, f));
}
let peso = 0;
for (const [da, a] of copie) { fs.copyFileSync(da, a); peso += fs.statSync(a).size; }

const schede = usate.filter((s) => s.tipo !== 'alfa').length;
const leggimi = [
    'GRAFICHE DEL WEBINAR · Come migliorare il merito creditizio (10 dicembre 2026)',
    '',
    'Si comincia da «GUIDA AL MONTAGGIO.pdf»: spiega come mettere le grafiche nel video e,',
    'per ognuno dei ' + piano.video.length + ' video della registrazione, a che minuto entra ciascuna (' + piano.righe.length + ' inserimenti).',
    '',
    'In questa cartella:',
    '',
    '  GUIDA AL MONTAGGIO.pdf    la guida e il piano, con la miniatura di ogni grafica',
    '  piano-di-montaggio.csv    lo stesso piano per Excel o Numbers, con i timecode',
    '  mp4/                      ' + schede + ' schede animate a tutto schermo (' + reg.larghezza + ' × ' + reg.altezza + ', ' + (generate.fps || 30) + ' fotogrammi al secondo, senza audio)',
    '  jpg/                      le stesse schede ferme, per prolungarle',
    '  alfa/                     ' + (usate.length - schede) + ' sottopancia con il fondo trasparente (.mov ProRes 4444, .webm, .png)',
    '  slide-16x9.pdf            tutte le schede ferme, una per pagina, da sfogliare',
    '',
    'La registrazione non è qui: i video restano dove sono.',
    'Formato della registrazione: ' + reg.larghezza + ' × ' + reg.altezza + ', ' + reg.fps + ' fotogrammi al secondo. La timeline va impostata così.',
    '',
    'In breve: la registrazione sulla traccia V1 con il suo audio, le grafiche sulla traccia V2',
    'al tempo «Entra» del piano. Le grafiche non hanno audio: sotto si continua a sentire il relatore.',
    ''
].join('\r\n');
fs.writeFileSync(path.join(DOVE, 'LEGGIMI.txt'), leggimi);

console.log('Cartella pronta: %s\n  %d schede animate, %d immagini ferme, %d sottopancia, la guida, il piano in CSV, le slide in PDF (%d MB)',
    DOVE, schede, schede, usate.length - schede, Math.round(peso / 1048576));
