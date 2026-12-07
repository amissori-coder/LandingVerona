#!/usr/bin/env node
// Il piano di montaggio: per ogni video della registrazione, il minuto in cui entra ogni
// grafica, quando esce e la frase su cui parte. I tempi sono in montaggio.json (vengono
// dalla trascrizione parola per parola della registrazione); nomi e durate delle grafiche
// da out/scaletta.json, quindi va lanciato dopo genera.cjs.
//
//   MONTAGGIO.md, montaggio.csv     la tabella, da leggere e da aprire in Excel
//   out/piano-di-montaggio.pdf      la stessa tabella con la miniatura di ogni grafica
//
// Uso:  node montaggio.cjs
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');

const USCITA = path.join(__dirname, 'out');
const MINIATURE = path.join(USCITA, '.miniature');
const piano = JSON.parse(fs.readFileSync(path.join(__dirname, 'montaggio.json'), 'utf8'));
const scaletta = JSON.parse(fs.readFileSync(path.join(USCITA, 'scaletta.json'), 'utf8')).scene;
const perNumero = Object.fromEntries(scaletta.map((s) => [s.file.slice(0, 3), s]));

const due = (n) => String(n).padStart(2, '0');
// 71.3 -> «01:11,3»
const tempo = (s) => { const d = Math.round(s * 10); return due(Math.floor(d / 600)) + ':' + due(Math.floor(d / 10) % 60) + ',' + (d % 10); };
// i secondi sul video unico, se i cinque file si mettono in fila senza tagli: «1:12:05»
const unito = (s) => { const t = Math.round(s); return Math.floor(t / 3600) + ':' + due(Math.floor(t / 60) % 60) + ':' + due(t % 60); };
const secondi = (s) => String(Math.round(s * 10) / 10).replace('.', ',');
const esc = (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const inizio = {};
piano.video.reduce((somma, v) => { inizio[v.n] = somma; return somma + v.durata; }, 0);

// ogni riga con tutto quello che serve a chi monta
const righe = piano.righe.map((r) => {
    const s = perNumero[r.grafica];
    if (!s) throw new Error('Grafica sconosciuta nel piano di montaggio: ' + r.grafica);
    const alfa = s.tipo === 'alfa';
    const fineClip = r.entra + s.durata;
    const esce = r.ferma ? r.fino : (r.taglia || fineClip);
    let comeEsce;
    if (r.ferma) comeEsce = tempo(r.fino);
    else if (r.taglia) comeEsce = tempo(r.taglia) + ' (tagliata)';
    else if (r.fino && r.fino > fineClip + .5) comeEsce = tempo(r.fino) + ' (video fino a ' + tempo(fineClip) + ', poi immagine ferma)';
    else comeEsce = tempo(fineClip);
    return Object.assign({}, r, {
        scena: s, alfa, esce, comeEsce,
        file: r.ferma ? 'jpg/' + s.file + '.jpg' : alfa ? 'alfa/' + s.file + '.mov' : 'mp4/' + s.file + '.mp4',
        che: r.ferma ? 'immagine ferma' : alfa ? 'sottopancia' : 'video',
        uscita: r.ferma || (r.fino && r.fino > fineClip + .5) ? r.fino : esce
    });
});

// --------------------------------------------------------------------- MONTAGGIO.md
const md = [
    '# Piano di montaggio',
    '',
    '**Come migliorare il merito creditizio** · registrazione del 7 dicembre 2026, cinque video.',
    '',
    'Per ogni video, il punto in cui entra ogni grafica. I tempi sono presi dal parlato, parola per parola, e sono quelli del singolo file (minuti:secondi,decimi dall’inizio di quel video).',
    '',
    '- **Entra**: il momento in cui far partire la grafica, a tutto schermo, lasciando sotto l’audio del relatore.',
    '- **Esce**: la fine del video della grafica. Dove è scritto «poi immagine ferma», il relatore sta ancora parlando di quel tema: si prolunga con il `jpg` che ha lo stesso nome fino al tempo indicato. «Tagliata» vuol dire che la grafica successiva arriva prima che questa finisca.',
    '- **Immagine ferma**: righe in cui si riprende solo il `jpg` di una grafica già vista, perché il relatore ci torna sopra.',
    '- I **sottopancia** (`alfa/…`) si sovrappongono al video, non lo coprono.',
    ''
];
for (const v of piano.video) {
    md.push('', '## Video ' + v.n + ' · `' + v.file + '`', '', v.titolo + ' · dura ' + tempo(v.durata) + (inizio[v.n] ? ' · sul video unito comincia a ' + unito(inizio[v.n]) : ''), '',
        '| Entra | Grafica | Esce | Sulla frase | Note |', '|---|---|---|---|---|');
    for (const r of righe.filter((x) => x.video === v.n)) {
        md.push('| **' + tempo(r.entra) + '** | `' + r.file + '`<br>' + r.scena.nome.replace(/\|/g, ' ') + (r.ferma ? ' *(immagine ferma)*' : '') + ' | ' + r.comeEsce + ' | ' + r.frase.replace(/\|/g, ' ') + ' | ' + (r.nota || '').replace(/\|/g, ' ') + ' |');
    }
    const tagli = piano.tagli.filter((t) => t.video === v.n);
    if (tagli.length) md.push('', tagli.map((t) => '**Da ' + tempo(t.da) + ' alla fine:** ' + t.nota).join('  \n'));
}
md.push('', '## Passaggi senza grafica', '', 'Punti della registrazione che nel copione non c’erano (o erano diversi) e per i quali una scheda nuova starebbe bene.', '',
    '| Video | Minuto | Che cosa si dice | Scheda possibile |', '|---|---|---|---|');
for (const p of piano.senza_grafica) md.push('| ' + p.video + ' | ' + tempo(p.da) + ' | ' + p.frase + ' | ' + p.idea + ' |');
md.push('', '## Grafiche da non usare', '', 'Nella registrazione il passaggio corrispondente non c’è: i relatori lo hanno saltato o detto in un altro modo.', '');
for (const n of piano.non_usate) md.push('- `' + perNumero[n].file + '` · ' + perNumero[n].nome);
fs.writeFileSync(path.join(__dirname, 'MONTAGGIO.md'), md.join('\n') + '\n');

// --------------------------------------------------------------------- montaggio.csv
const campo = (x) => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"';
const foglio = [['Video', 'File del video', 'Entra', 'Entra (secondi)', 'Sul video unito', 'Che cosa', 'File della grafica', 'Grafica', 'Esce', 'Esce (secondi)', 'Frase', 'Note']]
    .concat(righe.map((r) => [r.video, piano.video[r.video - 1].file, tempo(r.entra), secondi(r.entra), unito(inizio[r.video] + r.entra), r.che, r.file, r.scena.nome,
        tempo(r.uscita), secondi(r.uscita), r.frase, [r.taglia ? 'Tagliata a ' + tempo(r.taglia) + '.' : '', !r.ferma && r.fino && r.fino > r.entra + r.scena.durata + .5 ? 'Video fino a ' + tempo(r.entra + r.scena.durata) + ', poi immagine ferma.' : '', r.nota || ''].filter(Boolean).join(' ')]));
fs.writeFileSync(path.join(__dirname, 'montaggio.csv'), '﻿' + foglio.map((x) => x.map(campo).join(';')).join('\r\n') + '\r\n');

// --------------------------------------------------------------------- il PDF con le miniature
function miniatura(s) {
    const alfa = s.tipo === 'alfa';
    const origine = path.join(USCITA, alfa ? 'alfa' : 'jpg', s.file + (alfa ? '.png' : '.jpg'));
    if (!fs.existsSync(origine)) return null;
    const file = path.join(MINIATURE, s.file + '.jpg');
    const args = alfa
        ? ['-f', 'lavfi', '-i', 'color=c=0x4a4f57:s=1920x1080', '-i', origine, '-filter_complex', '[0][1]overlay,scale=760:-2', '-frames:v', '1']
        : ['-i', origine, '-vf', 'scale=760:-2', '-frames:v', '1'];
    const esito = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y'].concat(args, ['-q:v', '4', file]), { stdio: 'inherit' });
    return esito.status === 0 ? file : null;
}

(async () => {
    fs.mkdirSync(MINIATURE, { recursive: true });
    const PER_PAGINA = 6;
    const pagine = [];
    for (const v of piano.video) {
        const sue = righe.filter((x) => x.video === v.n);
        for (let i = 0; i < sue.length; i += PER_PAGINA) {
            const corpo = sue.slice(i, i + PER_PAGINA).map((r) => {
                const immagine = miniatura(r.scena);
                return '<article>' +
                    '<div class="quando"><b>' + tempo(r.entra) + '</b><span>esce ' + esc(r.comeEsce) + '</span><i>sul video unito ' + unito(inizio[r.video] + r.entra) + '</i></div>' +
                    (immagine ? '<img src="' + pathToFileURL(immagine).href + '" alt="">' : '<div class="vuota"></div>') +
                    '<div class="testo"><h2>' + esc(r.scena.nome) + '</h2><p class="file">' + esc(r.file) + (r.ferma ? ' · solo immagine ferma' : r.alfa ? ' · sottopancia, sopra il video' : '') + '</p>' +
                    '<p class="frase">' + esc(r.frase) + '</p>' + (r.nota ? '<p class="nota">' + esc(r.nota) + '</p>' : '') + '</div></article>';
            }).join('');
            const tagli = i + PER_PAGINA >= sue.length ? piano.tagli.filter((t) => t.video === v.n).map((t) => '<p class="taglio"><b>Da ' + tempo(t.da) + ' alla fine</b> ' + esc(t.nota) + '</p>').join('') : '';
            pagine.push('<section><header><span>Video ' + v.n + ' · ' + esc(v.file) + (i ? ' (segue)' : '') + '</span><span>' + esc(v.titolo) + '</span></header>' + corpo + tagli + '</section>');
        }
    }
    const altre = '<section><header><span>Passaggi senza grafica</span><span>Idee per schede nuove</span></header><table>' +
        piano.senza_grafica.map((p) => '<tr><td><b>Video ' + p.video + ' · ' + tempo(p.da) + '</b></td><td>' + esc(p.frase) + '</td><td>' + esc(p.idea) + '</td></tr>').join('') + '</table>' +
        '<header class="secondo"><span>Grafiche da non usare</span><span>Nella registrazione il passaggio non c’è</span></header><ul>' +
        piano.non_usate.map((n) => '<li><code>' + esc(perNumero[n].file) + '</code> ' + esc(perNumero[n].nome) + '</li>').join('') + '</ul></section>';

    const carattere = (nome) => pathToFileURL(path.join(__dirname, 'font', nome)).href;
    const html = '<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><title>Piano di montaggio</title><style>' +
        '@font-face{font-family:Montserrat;src:url("' + carattere('montserrat.woff2') + '");font-weight:100 900}' +
        '@font-face{font-family:Inter;src:url("' + carattere('inter.woff2') + '");font-weight:100 900}' +
        '@page{size:A4;margin:0}*{box-sizing:border-box;margin:0;padding:0}' +
        'body{font:8.6pt/1.4 Inter,sans-serif;color:#0A2844;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
        'section{width:210mm;height:297mm;padding:12mm 13mm 10mm;page-break-after:always;overflow:hidden}section:last-child{page-break-after:auto}' +
        'header{display:flex;justify-content:space-between;gap:6mm;align-items:baseline;padding-bottom:2.6mm;border-bottom:.5pt solid #B9DAF7;font:700 7.4pt Montserrat,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#2A5A85}' +
        'header span:last-child{font-weight:600;color:#7a93ab;letter-spacing:.06em;text-align:right;text-transform:none}header.secondo{margin-top:10mm}' +
        'article{display:grid;grid-template-columns:31mm 60mm minmax(0,1fr);gap:5mm;padding:3.6mm 0;border-bottom:.5pt solid #dbe7f2;height:42.6mm;align-items:start}' +
        '.quando b{display:block;font:800 17pt/1.05 Montserrat,sans-serif;color:#164068;font-variant-numeric:tabular-nums}' +
        '.quando span{display:block;margin-top:1.4mm;font-size:7.4pt;line-height:1.3;color:#3f5d79}.quando i{display:block;margin-top:1.4mm;font-style:normal;font-size:6.8pt;color:#8aa0b5}' +
        'img,.vuota{width:60mm;height:33.75mm;border-radius:1.5mm;display:block;background:#0A2844}' +
        '.testo{min-width:0;overflow:hidden;max-height:35mm}h2{font:800 9.6pt/1.22 Montserrat,sans-serif}.file{margin-top:.6mm;font:500 6.8pt ui-monospace,Menlo,Consolas,monospace;color:#5f7a94}' +
        '.frase{margin-top:1.4mm}.nota{margin-top:1mm;font-size:7.6pt;font-style:italic;color:#5f7a94}' +
        '.taglio{margin-top:3mm;padding:2.4mm 3mm;background:#fdf3e1;border-left:2pt solid #EEBB5E;font-size:8pt}.taglio b{margin-right:1.5mm}' +
        'table{width:100%;border-collapse:collapse;margin-top:3mm}td{padding:2.4mm 2mm 2.4mm 0;border-bottom:.5pt solid #dbe7f2;vertical-align:top}td:first-child{white-space:nowrap;color:#164068}' +
        'ul{margin-top:3mm;list-style:none}li{padding:1.6mm 0;border-bottom:.5pt solid #dbe7f2}code{font:500 7.4pt ui-monospace,Menlo,Consolas,monospace;color:#5f7a94;margin-right:2mm}' +
        '.copertina{display:flex;flex-direction:column;justify-content:center;background:linear-gradient(150deg,#0B2A49,#12395F 50%,#194876);color:#fff}' +
        '.copertina img{width:58mm;height:auto;background:none;border-radius:0;margin-bottom:20mm}' +
        '.copertina small{font:700 8pt Montserrat,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#7DB8EE}' +
        '.copertina h1{font:900 30pt/1.1 Montserrat,sans-serif;margin:4mm 0 5mm}.copertina p{font-size:11pt;line-height:1.5;color:rgba(255,255,255,.82);max-width:160mm}' +
        '.copertina ul{margin-top:12mm;font-size:9.6pt;line-height:1.5;color:rgba(255,255,255,.84);max-width:165mm}.copertina li{padding:2.2mm 0;border-top:.5pt solid rgba(255,255,255,.18);border-bottom:0}.copertina li b{color:#fff}' +
        '</style></head><body>' +
        '<section class="copertina"><img src="' + pathToFileURL(path.join(__dirname, '..', 'assets', 'logo-revilaw-bianco.png')).href + '" alt="Revilaw">' +
        '<small>Next Generation Business · Webinar sul merito creditizio</small><h1>Piano di montaggio</h1>' +
        '<p>Dove entra ogni grafica nei cinque video della registrazione: ' + righe.length + ' inserimenti, con i tempi presi dal parlato parola per parola.</p>' +
        '<ul><li><b>Il tempo grande</b> è il momento di ingresso, dall’inizio di quel video (minuti:secondi,decimi). Sotto, lo stesso momento se i cinque video vengono messi in fila senza tagli.</li>' +
        '<li><b>Esce</b> è la fine del video della grafica. «Poi immagine ferma»: il relatore sta ancora parlando di quel tema, e la scheda si prolunga con il jpg dello stesso nome. «Tagliata»: la grafica successiva arriva prima.</li>' +
        '<li><b>I sottopancia</b> si sovrappongono al video; tutte le altre grafiche vanno a tutto schermo, con l’audio del relatore che continua.</li>' +
        '<li>In fondo: i passaggi rimasti senza grafica e le grafiche da non usare.</li></ul></section>' +
        pagine.join('') + altre + '</body></html>';
    const pagina = path.join(USCITA, 'piano.html');
    fs.writeFileSync(pagina, html);
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const p = await browser.newPage();
    await p.goto(pathToFileURL(pagina).href);
    await p.evaluate(() => document.fonts.ready);
    await p.pdf({ path: path.join(USCITA, 'piano-di-montaggio.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true });
    await browser.close();
    fs.unlinkSync(pagina);
    console.log('Piano di montaggio scritto: %d inserimenti (MONTAGGIO.md, montaggio.csv, out/piano-di-montaggio.pdf, %d pagine)', righe.length, pagine.length + 2);
})().catch((e) => { console.error(e); process.exit(1); });
